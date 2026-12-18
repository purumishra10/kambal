import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import {
  CATEGORIES,
  IntakeAnalysisResultSchema,
  type IntakeAnalysisResult,
} from '@blanket-run/shared';
import { getConfig } from './config.js';
import { validationError } from './errors.js';

export interface IntakeImageInput {
  bytes?: Uint8Array;
  format?: 'jpeg' | 'png';
  s3Key?: string;
}

export interface IntakeClassifier {
  analyze(image: IntakeImageInput): Promise<IntakeAnalysisResult>;
}

export class MockClassifier implements IntakeClassifier {
  async analyze(_image: IntakeImageInput): Promise<IntakeAnalysisResult> {
    return {
      suggestions: [
        { category: 'BLANKET', qty: 12, confidence: 0.94 },
        { category: 'JACKET', qty: 8, confidence: 0.89 },
        { category: 'WOOLLEN_CAP', qty: 15, confidence: 0.86 },
      ],
      notes:
        'Detected folded wool blankets, quilted adult winter jackets, and knitted woollen caps. Review quantities before creating bundles.',
    };
  }
}

export interface BedrockSender {
  send(command: ConverseCommand): Promise<{
    output?: {
      message?: {
        content?: Array<{ text?: string }>;
      };
    };
  }>;
}

export interface S3ObjectReader {
  send(command: GetObjectCommand): Promise<{
    Body?: { transformToByteArray(): Promise<Uint8Array> };
    ContentType?: string;
  }>;
}

const BEDROCK_INTAKE_PROMPT = [
  'You are assisting a winter charity collection hub sorting donated clothing piles.',
  `Inspect the photo and estimate bundles strictly using these allowed categories: ${CATEGORIES.join(', ')}.`,
  'Return ONLY valid JSON (no markdown, no explanation outside JSON) matching this exact structure:',
  '{ "suggestions": [ { "category": "BLANKET", "qty": 10, "confidence": 0.9 } ], "notes": "Short helpful sorting summary" }',
  'Rules: qty must be an integer between 1 and 200; confidence must be between 0 and 1; omit categories not visible.',
].join('\n');

function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(candidate);
}

export class BedrockClassifier implements IntakeClassifier {
  private readonly modelId: string;
  private readonly bucket?: string;
  private readonly bedrock: BedrockSender;
  private readonly s3: S3ObjectReader;

  constructor(opts: {
    modelId: string;
    region?: string;
    bucket?: string;
    bedrockClient?: BedrockSender;
    s3Client?: S3ObjectReader;
  }) {
    const region = opts.region || getConfig().awsRegion;
    this.modelId = opts.modelId;
    this.bucket = opts.bucket;
    this.bedrock = opts.bedrockClient ?? new BedrockRuntimeClient({ region });
    this.s3 = opts.s3Client ?? new S3Client({ region });
  }

  private async resolveImageBytes(
    image: IntakeImageInput,
  ): Promise<{ bytes: Uint8Array; format: 'jpeg' | 'png' }> {
    if (image.bytes && image.format) {
      return { bytes: image.bytes, format: image.format };
    }

    if (image.s3Key) {
      if (!this.bucket) {
        throw validationError('INTAKE_BUCKET is not configured for s3Key analysis');
      }
      const obj = await this.s3.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: image.s3Key,
        }),
      );
      if (!obj.Body) {
        throw validationError(`S3 object ${image.s3Key} has no body`);
      }
      const bytes = await obj.Body.transformToByteArray();
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
        throw validationError('S3 image must be between 1 byte and 4 MB');
      }
      const format = detectImageFormat(bytes, obj.ContentType, image.s3Key);
      if (!format) {
        throw validationError('S3 image must be a valid JPEG or PNG file');
      }
      return { bytes, format };
    }

    throw validationError('Either image bytes or s3Key is required');
  }

  async analyze(image: IntakeImageInput): Promise<IntakeAnalysisResult> {
    const { bytes, format } = await this.resolveImageBytes(image);

    const res = await this.bedrock.send(
      new ConverseCommand({
        modelId: this.modelId,
        messages: [
          {
            role: 'user',
            content: [
              { text: BEDROCK_INTAKE_PROMPT },
              {
                image: {
                  format,
                  source: { bytes },
                },
              },
            ],
          },
        ],
        inferenceConfig: {
          maxTokens: 512,
          temperature: 0.1,
        },
      }),
    );

    const textParts = (res.output?.message?.content ?? [])
      .map((part) => part.text)
      .filter((t): t is string => typeof t === 'string');
    const rawText = textParts.join('\n');
    if (!rawText) {
      throw new Error('Bedrock Converse API returned an empty response');
    }

    const parsedJson = extractJsonObject(rawText);
    return IntakeAnalysisResultSchema.parse(parsedJson);
  }
}

export function getIntakeClassifier(): IntakeClassifier {
  const cfg = getConfig();
  if (cfg.classifierMode === 'bedrock' && cfg.bedrockModelId) {
    return new BedrockClassifier({
      modelId: cfg.bedrockModelId,
      region: cfg.awsRegion,
      bucket: cfg.intakeBucket,
    });
  }
  return new MockClassifier();
}

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

function detectImageFormat(
  buf: Uint8Array,
  contentType?: string,
  keyHint?: string,
): 'jpeg' | 'png' | undefined {
  const isPng =
    buf.byteLength >= 4 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
  if (isPng) return 'png';

  const isJpeg =
    buf.byteLength >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (isJpeg) return 'jpeg';

  if (contentType?.toLowerCase().includes('png') || keyHint?.toLowerCase().endsWith('.png')) {
    return 'png';
  }
  if (
    contentType?.toLowerCase().includes('jpeg') ||
    contentType?.toLowerCase().includes('jpg') ||
    keyHint?.toLowerCase().endsWith('.jpg') ||
    keyHint?.toLowerCase().endsWith('.jpeg')
  ) {
    return 'jpeg';
  }
  return undefined;
}

export function parseAndValidateBase64Image(raw: string): {
  bytes: Uint8Array;
  format: 'jpeg' | 'png';
} {
  let mimeHint: 'jpeg' | 'png' | undefined;
  let base64Payload = raw.trim();

  const dataUrlMatch = /^data:image\/(jpeg|jpg|png);base64,(.+)$/i.exec(base64Payload);
  if (dataUrlMatch) {
    const ext = dataUrlMatch[1]!.toLowerCase();
    mimeHint = ext === 'png' ? 'png' : 'jpeg';
    base64Payload = dataUrlMatch[2]!;
  } else if (base64Payload.startsWith('data:')) {
    throw validationError('Unsupported image type; upload a JPEG or PNG image');
  }

  const buf = Buffer.from(base64Payload, 'base64');
  if (buf.byteLength === 0) {
    throw validationError('Uploaded image is empty');
  }
  if (buf.byteLength > MAX_IMAGE_BYTES) {
    throw validationError('Image exceeds maximum size of 4 MB');
  }

  const format = detectImageFormat(buf) ?? mimeHint;
  if (!format) {
    throw validationError('Image must be a valid JPEG or PNG file (max 4 MB)');
  }

  return { bytes: buf, format };
}

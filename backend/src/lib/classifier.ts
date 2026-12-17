import type { IntakeAnalysisResult } from '@blanket-run/shared';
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

export function getIntakeClassifier(): IntakeClassifier {
  const cfg = getConfig();
  if (cfg.classifierMode === 'bedrock') {
    // Phase 2 task 2.6 wires BedrockClassifier via Converse API; falls back safely if unset locally.
    return new MockClassifier();
  }
  return new MockClassifier();
}

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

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

  const isPng =
    buf.byteLength >= 4 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
  const isJpeg =
    buf.byteLength >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;

  const format = isPng ? 'png' : isJpeg ? 'jpeg' : mimeHint;
  if (!format) {
    throw validationError('Image must be a valid JPEG or PNG file (max 4 MB)');
  }

  return { bytes: buf, format };
}

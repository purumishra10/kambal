import { IntakeAnalyzeBodySchema } from '@blanket-run/shared';
import { getUser, requireRoles } from '../lib/auth.js';
import { getIntakeClassifier, parseAndValidateBase64Image } from '../lib/classifier.js';
import { getConfig } from '../lib/config.js';
import { validationError } from '../lib/errors.js';
import type { Router } from '../lib/router.js';

export function registerIntakeRoutes(router: Router): void {
  router.post('/intake/analyze', async (ctx) => {
    const user = await getUser(ctx.event);
    requireRoles(user, ['COLLECTION_ADMIN']);

    const body = IntakeAnalyzeBodySchema.parse(ctx.parseJsonBody());
    const cfg = getConfig();
    const classifier = getIntakeClassifier();

    if (body.imageBase64) {
      const { bytes, format } = parseAndValidateBase64Image(body.imageBase64);
      return classifier.analyze({ bytes, format });
    }

    if (body.s3Key) {
      return classifier.analyze({ s3Key: body.s3Key });
    }

    throw validationError(
      cfg.authMode === 'dev'
        ? 'imageBase64 is required in dev mode'
        : 's3Key or imageBase64 is required',
    );
  });
}

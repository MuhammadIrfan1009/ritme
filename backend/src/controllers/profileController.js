import { updateProfileSchema } from '../schemas/profileSchema.js';
import { getProfile, updateProfile } from '../services/profileService.js';

export async function handleGetProfile(req, res, next) {
  try {
    const profile = await getProfile(req.supabase, req.user.id);
    return res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handlePatchProfile(req, res, next) {
  try {
    const parsed = updateProfileSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const err = new Error(
        parsed.error.issues.map((issue) => issue.message).join('; ')
      );
      err.statusCode = 400;
      err.code = 'VALIDATION_ERROR';
      return next(err);
    }

    const updated = await updateProfile(req.supabase, req.user.id, parsed.data);
    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

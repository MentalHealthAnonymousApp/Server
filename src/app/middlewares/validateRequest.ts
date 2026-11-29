import { NextFunction, Request, Response } from 'express';
import { AnyZodObject } from 'zod';
import catchAsync from '../utilities/catchasync';

const validateRequest = (schema: AnyZodObject) => {
  return catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const parsed = await schema.parseAsync({
      body: req.body,
      cookies: req.cookies,
    });
    // Use the parsed body so fields that are not in the schema (e.g. role, isBlocked)
    // never reach the services (prevents mass assignment).
    if (parsed && typeof parsed === 'object' && 'body' in parsed && parsed.body !== undefined) {
      req.body = parsed.body;
    }
    return next();
  });
};

export default validateRequest;

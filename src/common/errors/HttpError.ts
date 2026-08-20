import { AppError } from './AppError';

export class HttpError extends AppError {
  constructor(statusCode: number, message: string, details?: unknown) {
    super(message, statusCode, details);
  }
}

export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(404, message);
  }
}

export class BadRequestError extends HttpError {
  constructor(message: string, details?: unknown) {
    super(400, message, details);
  }
}

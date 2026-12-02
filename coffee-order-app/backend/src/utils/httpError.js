export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function parsePositiveInt(value, fieldName = 'id') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new HttpError(400, `유효하지 않은 ${fieldName} 값입니다.`);
  }
  return num;
}

export function parseNonNegativeInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw new HttpError(400, `${fieldName}는 0 이상의 정수여야 합니다.`);
  }
  return num;
}

import { HttpContextToken } from '@angular/common/http';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);
export const IS_RETRY = new HttpContextToken<boolean>(() => false);

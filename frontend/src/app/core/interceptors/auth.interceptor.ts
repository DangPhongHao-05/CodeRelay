import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { HttpError } from '../services/http-error';
import { TokenRefreshService } from '../services/token-refresh.service';
import { TokenStorageService } from '../services/token-storage.service';
import { IS_RETRY, SKIP_AUTH } from './auth-http-context';

function attachBearerToken<T>(req: HttpRequest<T>, token: string | null): HttpRequest<T> {
  if (!token) {
    return req;
  }
  return req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenStorage = inject(TokenStorageService);
  const tokenRefresh = inject(TokenRefreshService);

  const isAuthPublic = req.context.get(SKIP_AUTH) || tokenRefresh.isAuthPublicPath(req.url);
  const isRetry = req.context.get(IS_RETRY);

  if (isAuthPublic) {
    return next(req);
  }

  const sendWithReactiveRetry = (sentAccessToken: string | null) => {
    const authedReq = attachBearerToken(req, sentAccessToken);
    return next(authedReq).pipe(
      catchError((err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 401) {
          if (isRetry) {
            tokenRefresh.forceLogout();
            return throwError(() => err);
          }

          return from(tokenRefresh.ensureRefreshed(sentAccessToken)).pipe(
            switchMap((outcome) => {
              if (outcome === 'refreshed') {
                const retryReq = attachBearerToken(
                  req.clone({ context: req.context.set(IS_RETRY, true) }),
                  tokenStorage.getAccessToken()
                );
                return next(retryReq).pipe(
                  catchError((retryErr: unknown) => {
                    if (retryErr instanceof HttpErrorResponse && retryErr.status === 401) {
                      tokenRefresh.forceLogout();
                    }
                    return throwError(() => retryErr);
                  })
                );
              }

              if (outcome === 'invalid') {
                tokenRefresh.forceLogout();
              }
              return throwError(() => err);
            })
          );
        }
        return throwError(() => err);
      })
    );
  };

  if (!isRetry) {
    const currentAccess = tokenStorage.getAccessToken();
    const currentRefresh = tokenStorage.getRefreshToken();
    if (
      currentRefresh &&
      (!currentAccess || tokenRefresh.isJwtExpiredOrExpiringSoon(currentAccess))
    ) {
      return from(tokenRefresh.ensureRefreshed()).pipe(
        switchMap((outcome) => {
          if (outcome === 'invalid') {
            tokenRefresh.forceLogout();
            return throwError(
              () =>
                new HttpError(
                  401,
                  'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.',
                  null
                )
            );
          }
          // On 'refreshed' or 'network_error', proceed with latest token (do not force logout on network error)
          return sendWithReactiveRetry(tokenStorage.getAccessToken());
        })
      );
    }
  }

  return sendWithReactiveRetry(tokenStorage.getAccessToken());
};

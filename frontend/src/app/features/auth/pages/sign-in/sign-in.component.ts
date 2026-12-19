import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { GoogleSignInButtonComponent } from '../../components/google-sign-in-button/google-sign-in-button.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-sign-in',
  standalone: true,
  imports: [FormsModule, RouterLink, GoogleSignInButtonComponent],
  template: `
    <div class="auth-layout">
      <aside class="auth-brand-panel">
        <div class="brand-mark">
          <span class="brand-badge">&lt;/&gt;</span>
          <span class="brand-name">CodeRelay</span>
        </div>

        <div class="brand-hero">
          <h2>
            Lập trình tiếp sức.
            <span>Cùng đội nhóm giải quyết bài toán theo từng lượt.</span>
          </h2>
          <p>
            Đăng nhập để tạo phòng, tham gia luyện tập hoặc thi đấu lập trình thời gian thực cùng bạn bè.
          </p>
        </div>

        <div class="brand-footer">CodeRelay – Code Together, Take Turns, Solve Together!</div>
      </aside>

      <main class="auth-main">
        <div class="auth-card">
          <header class="auth-header">
            <div class="brand-mark brand-mark-mobile">
              <span class="brand-badge">&lt;/&gt;</span>
              <span class="brand-name">CodeRelay</span>
            </div>
            <h1>Đăng nhập</h1>
            <p>Đăng nhập vào tài khoản <strong>CodeRelay</strong> của bạn</p>
          </header>

          @if (registeredSuccess()) {
            <div class="alert alert-success" role="status" aria-live="polite">
              <span>Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.</span>
            </div>
          }

          @if (errorMessage()) {
            <div class="alert alert-error" role="alert" aria-live="polite">
              <strong>Đăng nhập thất bại</strong>
              <span>{{ errorMessage() }}</span>
            </div>
          }

          <form class="auth-form" (ngSubmit)="onSubmit()" novalidate>
            <div class="field">
              <label for="signin-username">Tên đăng nhập</label>
              <input
                id="signin-username"
                name="username"
                type="text"
                autocomplete="username"
                spellcheck="false"
                placeholder="Nhập tên đăng nhập…"
                [ngModel]="username()"
                (ngModelChange)="onUsernameChange($event)"
                [disabled]="loading()"
                required
              />
            </div>

            <div class="field">
              <label for="signin-password">Mật khẩu</label>
              <div class="input-group">
                <input
                  id="signin-password"
                  name="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="current-password"
                  placeholder="Nhập mật khẩu…"
                  [ngModel]="password()"
                  (ngModelChange)="onPasswordChange($event)"
                  [disabled]="loading()"
                  required
                />
                <button
                  type="button"
                  class="input-toggle"
                  (click)="togglePassword()"
                  [disabled]="loading()"
                  [attr.aria-label]="showPassword() ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'"
                >
                  {{ showPassword() ? 'Ẩn' : 'Hiện' }}
                </button>
              </div>
            </div>

            <button
              type="submit"
              class="btn btn-primary btn-lg btn-block"
              [disabled]="loading()"
            >
              @if (loading()) {
                <span class="spinner" aria-hidden="true"></span>
                <span>Đang đăng nhập…</span>
              } @else {
                <span>Đăng nhập</span>
              }
            </button>
          </form>

          <div class="divider"><span>hoặc</span></div>

          <app-google-sign-in-button [disabled]="loading()" />

          <div class="auth-footer-link">
            Chưa có tài khoản?
            <a routerLink="/signup">Đăng ký ngay</a>
          </div>
        </div>
      </main>
    </div>
  `,
})
export class SignInComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly username = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly errorMessage = signal('');
  readonly loading = signal(false);
  readonly registeredSuccess = signal(false);

  private readonly returnUrl: string;

  constructor() {
    const state =
      typeof history !== 'undefined'
        ? (history.state as { registered?: boolean; prefillUsername?: string } | null)
        : null;

    if (state?.registered) {
      this.registeredSuccess.set(true);
    }
    if (state?.prefillUsername) {
      this.username.set(state.prefillUsername);
    }

    const queryReturnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    this.returnUrl =
      queryReturnUrl && queryReturnUrl.startsWith('/') ? queryReturnUrl : '/';
  }

  onUsernameChange(value: string): void {
    this.username.set(value);
    if (this.errorMessage()) {
      this.errorMessage.set('');
    }
  }

  onPasswordChange(value: string): void {
    this.password.set(value);
    if (this.errorMessage()) {
      this.errorMessage.set('');
    }
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  async onSubmit(): Promise<void> {
    this.errorMessage.set('');
    const trimmedUsername = this.username().trim();
    const pwd = this.password();

    if (!trimmedUsername || !pwd) {
      this.errorMessage.set('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    this.loading.set(true);
    try {
      await this.authService.signin({ username: trimmedUsername, password: pwd });
      await this.router.navigateByUrl(this.returnUrl, { replaceUrl: true });
    } catch (err: unknown) {
      this.errorMessage.set(
        extractErrorMessage(err, 'Tên đăng nhập hoặc mật khẩu không chính xác.')
      );
    } finally {
      this.loading.set(false);
    }
  }
}

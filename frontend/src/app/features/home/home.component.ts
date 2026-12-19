import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/services/auth.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-shell">
      <header class="topbar">
        <a routerLink="/" class="brand-mark">
          <span class="brand-badge">&lt;/&gt;</span>
          <span class="brand-name">CodeRelay</span>
        </a>
        <div class="topbar-actions">
          <a routerLink="/profile" class="btn btn-outlined btn-sm">Hồ sơ cá nhân</a>
          <button type="button" class="btn btn-danger-outline btn-sm" (click)="onSignOut()">
            Đăng xuất
          </button>
        </div>
      </header>

      <main class="page-content">
        @if (authService.isInitializing()) {
          <div class="card text-center">
            <div class="spinner spinner-lg" aria-hidden="true"></div>
            <p class="muted">Đang tải thông tin người dùng…</p>
          </div>
        } @else {
          <section class="card hero-card">
            <h1>Xin chào, {{ displayName() }}!</h1>
            <p class="muted">
              Bạn đã đăng nhập vào <strong>CodeRelay</strong> với tài khoản
              <code>&#64;{{ authService.user()?.username }}</code>.
            </p>

            <div class="badge-row">
              <span class="badge badge-neutral">
                {{ authService.user()?.provider || 'INTERNAL' }}
              </span>
              @if (authService.user()?.email) {
                <span
                  class="badge"
                  [class.badge-success]="authService.user()?.email_verified"
                  [class.badge-danger]="!authService.user()?.email_verified"
                >
                  {{
                    authService.user()?.email_verified
                      ? 'Email đã xác thực'
                      : 'Email chưa xác thực'
                  }}
                </span>
              }
            </div>

            <div class="hero-actions">
              <a routerLink="/profile" class="btn btn-primary">Quản lý hồ sơ & bảo mật</a>
            </div>
          </section>
        }
      </main>
    </div>
  `,
})
export class HomeComponent {
  readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly displayName = computed(
    () => this.authService.user()?.display_name || this.authService.user()?.username || 'bạn'
  );

  async onSignOut(): Promise<void> {
    await this.authService.signout();
    await this.router.navigateByUrl('/signin', { replaceUrl: true });
  }
}

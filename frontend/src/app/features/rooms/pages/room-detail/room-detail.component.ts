import { NgTemplateOutlet } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../../../core/services/http-error';
import { AppShellComponent } from '../../../../shared/components/app-shell/app-shell.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { AuthService } from '../../../auth/services/auth.service';
import { LiveKitVideoCallComponent } from '../../components/livekit-video-call/livekit-video-call.component';
import {
  ParticipantRole,
  RoomDetail,
  RoomParticipant,
  TeamInfo,
  TurnSwapRequest,
} from '../../models/room.model';
import { RoomApiService } from '../../services/room-api.service';
import { RoomRealtimeService } from '../../services/room-realtime.service';

@Component({
  selector: 'app-room-detail',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    FormsModule,
    RouterLink,
    AppShellComponent,
    IconComponent,
    LiveKitVideoCallComponent,
  ],
  template: `
    <app-shell
      [breadcrumbs]="[
        { label: 'Phòng chơi', link: '/rooms' },
        { label: room()?.name || 'Phòng chơi' }
      ]"
    >
      @if (loading()) {
        <div class="lg-ui-card detail-loading">
          <span class="lg-spinner lg-spinner--lg" aria-hidden="true"></span>
          <p class="text-muted">Đang tải thông tin phòng…</p>
        </div>
      } @else if (errorMessage() && !room()) {
        <div class="lg-ui-card detail-error">
          <app-icon name="error" [size]="24" />
          <h2>Không thể mở phòng</h2>
          <p>{{ errorMessage() }}</p>
          <a routerLink="/rooms" class="lg-btn lg-btn-secondary lg-btn-ui">
            <app-icon name="arrow_back" [size]="16" />
            <span>Quay lại danh sách phòng</span>
          </a>
        </div>
      } @else if (room(); as currentRoom) {
        <ng-template #teamCardTemplate let-team>
          <section
            class="team-card"
            [class.team-card--mine]="currentRoom.current_user_team_id === team.id"
          >
            <div class="team-card__header">
              <div class="team-card__info">
                @if (canManageRequests() && !isRoomClosed() && editingTeamId() === team.id) {
                  <form
                    class="team-rename-form"
                    (ngSubmit)="onSaveTeamName(team.id)"
                  >
                    <input
                      type="text"
                      name="editingTeamName"
                      class="lg-input team-rename-input"
                      [ngModel]="editingTeamName()"
                      (ngModelChange)="editingTeamName.set($event)"
                      (keydown.escape)="cancelRenameTeam()"
                      maxlength="60"
                      placeholder="Tên đội mới"
                      autofocus
                      required
                    />
                    <div class="team-rename-actions">
                      <button
                        type="submit"
                        class="lg-btn lg-btn-accent lg-btn-ui team-mini-btn"
                        [disabled]="acting() || !editingTeamName().trim()"
                        title="Lưu tên đội"
                        aria-label="Lưu tên đội"
                      >
                        <app-icon name="check_circle" [size]="14" />
                      </button>
                      <button
                        type="button"
                        class="lg-btn lg-btn-secondary lg-btn-ui team-mini-btn"
                        (click)="cancelRenameTeam()"
                        [disabled]="acting()"
                        title="Hủy"
                        aria-label="Hủy đổi tên đội"
                      >
                        <app-icon name="close" [size]="14" />
                      </button>
                    </div>
                  </form>
                } @else {
                  <div class="team-title-row">
                    <h3 class="team-card__name">{{ team.name }}</h3>
                    @if (canManageRequests() && !isRoomClosed()) {
                      <div class="team-manage-btns">
                        <button
                          type="button"
                          class="team-icon-btn"
                          (click)="startRenameTeam(team)"
                          [disabled]="acting()"
                          title="Đổi tên đội"
                          aria-label="Đổi tên đội"
                        >
                          <app-icon name="edit" [size]="13" />
                        </button>
                      </div>
                    }
                  </div>
                }
                <span class="team-card__count">
                  {{ team.member_count }} / {{ currentRoom.max_members_per_team }} thành viên
                </span>
              </div>

              @if (currentRoom.current_user_team_id === team.id) {
                <span class="lg-badge" data-tone="success">Đội của bạn</span>
              } @else if (team.member_count < currentRoom.max_members_per_team) {
                <button
                  type="button"
                  class="lg-btn lg-btn-secondary lg-btn-ui team-join-icon-btn"
                  (click)="onJoinTeam(team.id)"
                  [disabled]="acting()"
                  [title]="currentUserTeam() ? 'Đổi sang đội này' : 'Vào đội này'"
                  [attr.aria-label]="currentUserTeam() ? 'Đổi sang đội này' : 'Vào đội này'"
                >
                  <app-icon name="door_open" [size]="15" />
                </button>
              }
            </div>

            <ul class="member-list">
              @for (member of participantsOfTeam(team.id); track member.id) {
                <li class="member-row">
                  <span class="lg-avatar lg-avatar--sm">
                    @if (member.avatar_url) {
                      <img [src]="member.avatar_url" [alt]="memberName(member)" />
                    } @else {
                      {{ memberInitial(member) }}
                    }
                  </span>
                  <div class="member-meta">
                    <div class="member-name-row">
                      <span class="member-name truncate">{{ memberName(member) }}</span>
                      <span
                        class="lg-badge role-badge"
                        [attr.data-tone]="roleBadgeTone(member.role)"
                        data-dot="false"
                      >
                        {{ roleLabel(member.role) }}
                      </span>
                    </div>
                    <span class="member-sub">
                      @if (member.turn_order) {
                        Lượt #{{ member.turn_order }}
                      }
                    </span>
                    @if (
                      (currentRoom.current_user_team_id === team.id &&
                        member.user_id !== currentUserId()) ||
                      (isHost() && member.role !== 'HOST') ||
                      canKickMember(member)
                    ) {
                      <div class="member-actions">
                        @if (
                          currentRoom.current_user_team_id === team.id &&
                          member.user_id !== currentUserId()
                        ) {
                          @if (outgoingSwapTo(member.user_id); as outSwap) {
                            <span class="swap-pending-hint" title="Đang chờ xác nhận đổi lượt">
                              <app-icon name="clock" [size]="13" />
                            </span>
                            <button
                              type="button"
                              class="cohost-toggle-btn"
                              (click)="onCancelTurnSwap(outSwap.id)"
                              [disabled]="acting()"
                              title="Hủy yêu cầu đổi lượt"
                              aria-label="Hủy yêu cầu đổi lượt"
                            >
                              <app-icon name="close" [size]="13" />
                            </button>
                          } @else if (incomingSwapFrom(member.user_id); as inSwap) {
                            <button
                              type="button"
                              class="cohost-toggle-btn swap-accept-btn"
                              (click)="onAcceptTurnSwap(inSwap.id)"
                              [disabled]="acting()"
                              title="Đồng ý đổi vị trí lượt"
                              aria-label="Đồng ý đổi vị trí lượt"
                            >
                              <app-icon name="check_circle" [size]="13" />
                            </button>
                          } @else {
                            <button
                              type="button"
                              class="cohost-toggle-btn"
                              (click)="onRequestTurnSwap(member.user_id)"
                              [disabled]="acting()"
                              title="Yêu cầu đổi vị trí lượt"
                              aria-label="Yêu cầu đổi vị trí lượt"
                            >
                              <app-icon name="swap" [size]="13" />
                            </button>
                          }
                        }

                        @if (isHost() && member.role !== 'HOST') {
                          <button
                            type="button"
                            class="cohost-toggle-btn"
                            (click)="onToggleCoHost(member)"
                            [disabled]="acting()"
                            [title]="member.role === 'CO_HOST' ? 'Gỡ quyền đồng tổ chức' : 'Bổ nhiệm đồng tổ chức'"
                            [attr.aria-label]="member.role === 'CO_HOST' ? 'Gỡ quyền đồng tổ chức' : 'Bổ nhiệm đồng tổ chức'"
                          >
                            <app-icon [name]="member.role === 'CO_HOST' ? 'shield_off' : 'shield'" [size]="13" />
                          </button>
                        }

                        @if (canKickMember(member)) {
                          <button
                            type="button"
                            class="cohost-toggle-btn kick-member-btn"
                            (click)="kickTarget.set(member)"
                            [disabled]="acting()"
                            title="Loại khỏi phòng"
                            aria-label="Loại khỏi phòng"
                          >
                            <app-icon name="user_minus" [size]="13" />
                          </button>
                        }
                      </div>
                    }
                  </div>
                </li>
              } @empty {
                <li class="member-empty">Chưa có thành viên</li>
              }
            </ul>
          </section>
        </ng-template>

        <div class="lg-page-header">
          <div class="detail-header-meta">
            <div class="detail-title-row">
              <h1>{{ currentRoom.name }}</h1>
              @if (isJoined()) {
                <div class="code-box">
                  <span class="code-masked font-mono" [attr.aria-label]="showRoomCode() ? 'Mã phòng' : 'Mã phòng đang ẩn'">
                    {{ showRoomCode() ? currentRoom.code : '••••••••' }}
                  </span>
                  <button
                    type="button"
                    class="code-action-btn"
                    (click)="showRoomCode.set(!showRoomCode())"
                    [title]="showRoomCode() ? 'Ẩn mã phòng' : 'Xem mã phòng'"
                    [attr.aria-label]="showRoomCode() ? 'Ẩn mã phòng' : 'Xem mã phòng'"
                  >
                    <app-icon [name]="showRoomCode() ? 'visibility_off' : 'visibility'" [size]="14" />
                  </button>
                  <button
                    type="button"
                    class="code-action-btn"
                    (click)="copyCode(currentRoom.code)"
                    title="Sao chép mã phòng"
                  >
                    <app-icon name="copy" [size]="14" />
                  </button>
                </div>
                @if (copied()) {
                  <span class="lg-badge" data-tone="success">Đã sao chép</span>
                }
              }
              @if (currentRoom.is_private) {
                <span class="lg-badge" data-dot="false">
                  <app-icon name="lock" [size]="12" />
                  <span>Riêng tư</span>
                </span>
              }
            </div>
            <div class="detail-badges">
              <span class="lg-badge" [attr.data-tone]="currentRoom.mode === 'COMPETITION' ? 'warning' : 'info'">
                {{ currentRoom.mode === 'COMPETITION' ? 'Thi đấu' : 'Luyện tập' }}
              </span>
              <span class="lg-badge" data-dot="false">{{ currentRoom.difficulty_filter }}</span>
              <span
                class="lg-badge"
                [attr.data-tone]="isRoomClosed() ? 'danger' : 'success'"
              >
                {{ currentRoom.status }}
              </span>
              <span class="detail-meta-text">
                {{ currentRoom.turn_duration_seconds }}s / lượt ·
                {{ currentRoom.match_duration_seconds / 60 }} phút
              </span>
            </div>
          </div>

          <div class="detail-actions">
            @if (!isRoomClosed() && sidebarCollapsed()) {
              <button
                type="button"
                class="lg-btn lg-btn-secondary lg-btn-ui icon-btn-compact"
                (click)="sidebarCollapsed.set(false)"
                title="Hiện danh sách đội"
                aria-label="Hiện danh sách đội"
              >
                <app-icon name="panel_left_open" [size]="15" />
                <span>{{ currentRoom.teams.length }}</span>
              </button>
            }
            <a
              routerLink="/rooms"
              class="lg-btn lg-btn-secondary lg-btn-ui icon-btn-compact"
              title="Quay lại danh sách phòng"
              aria-label="Quay lại danh sách phòng"
            >
              <app-icon name="arrow_back" [size]="15" />
            </a>
            @if (!isRoomClosed() && isJoined()) {
              @if (isHost()) {
                <button
                  type="button"
                  class="lg-btn lg-btn-danger lg-btn-ui"
                  (click)="openCloseModal()"
                  [disabled]="acting()"
                >
                  <app-icon name="phone_off" [size]="15" />
                  <span>Tắt phòng</span>
                </button>
              } @else {
                <button
                  type="button"
                  class="lg-btn lg-btn-secondary lg-btn-ui"
                  (click)="onLeaveRoom()"
                  [disabled]="acting()"
                >
                  <app-icon name="logout" [size]="15" />
                  <span>Rời phòng</span>
                </button>
              }
            } @else if (!isRoomClosed() && isPending()) {
              <button
                type="button"
                class="lg-btn lg-btn-secondary lg-btn-ui"
                (click)="onLeaveRoom()"
                [disabled]="acting()"
              >
                <app-icon name="close" [size]="15" />
                <span>Hủy yêu cầu</span>
              </button>
            } @else if (!isRoomClosed() && !isRejected() && !isKicked()) {
              <button
                type="button"
                class="lg-btn lg-btn-accent lg-btn-ui"
                (click)="onJoinTeam()"
                [disabled]="acting()"
              >
                <app-icon name="door_open" [size]="15" />
                <span>Tham gia phòng</span>
              </button>
            }
          </div>
        </div>

        @if (errorMessage()) {
          <div class="detail-alert" role="alert">
            <app-icon name="error" [size]="16" />
            <span>{{ errorMessage() }}</span>
          </div>
        }

        @if (isRoomClosed()) {
          <div class="lg-ui-card state-card state-card--danger">
            <div class="state-card__icon state-card__icon--danger">
              <app-icon name="phone_off" [size]="28" />
            </div>
            <h2>Phòng họp đã kết thúc</h2>
            <p>Chủ phòng đã tắt phòng nên toàn bộ thành viên đã rời khỏi cuộc họp.</p>
            <a routerLink="/rooms" class="lg-btn lg-btn-secondary lg-btn-ui">
              <app-icon name="arrow_back" [size]="16" />
              <span>Quay lại danh sách phòng</span>
            </a>
          </div>
        } @else if (isPending()) {
          <div class="lg-ui-card state-card">
            <span class="lg-spinner lg-spinner--lg" aria-hidden="true"></span>
            <h2>Đang chờ phê duyệt</h2>
            <p>
              Bạn đang yêu cầu tham gia phòng <strong>{{ currentRoom.name }}</strong>.
              Đang chờ chủ phòng hoặc người đồng tổ chức duyệt yêu cầu tham gia…
            </p>
            <button
              type="button"
              class="lg-btn lg-btn-secondary lg-btn-ui"
              (click)="onLeaveRoom()"
              [disabled]="acting()"
            >
              <app-icon name="close" [size]="16" />
              <span>Hủy yêu cầu</span>
            </button>
          </div>
        } @else if (isKicked()) {
          <div class="lg-ui-card state-card state-card--danger">
            <div class="state-card__icon state-card__icon--danger">
              <app-icon name="logout" [size]="28" />
            </div>
            <h2>Bạn đã bị loại khỏi phòng</h2>
            <p>Chủ phòng hoặc người đồng tổ chức đã mời bạn ra khỏi phòng này.</p>
            <a routerLink="/rooms" class="lg-btn lg-btn-secondary lg-btn-ui">
              <app-icon name="arrow_back" [size]="16" />
              <span>Quay lại danh sách phòng</span>
            </a>
          </div>
        } @else if (isRejected()) {
          <div class="lg-ui-card state-card state-card--danger">
            <div class="state-card__icon state-card__icon--danger">
              <app-icon name="error" [size]="28" />
            </div>
            <h2>Yêu cầu bị từ chối</h2>
            <p>Yêu cầu tham gia phòng đã bị từ chối.</p>
            <div class="state-card__actions">
              <button
                type="button"
                class="lg-btn lg-btn-accent lg-btn-ui"
                (click)="onJoinTeam()"
                [disabled]="acting()"
              >
                <app-icon name="door_open" [size]="16" />
                <span>Gửi lại yêu cầu</span>
              </button>
              <a routerLink="/rooms" class="lg-btn lg-btn-secondary lg-btn-ui">
                <app-icon name="arrow_back" [size]="16" />
                <span>Quay lại danh sách</span>
              </a>
            </div>
          </div>
        } @else {
          @if (canManageRequests() && pendingParticipants().length > 0) {
            <section class="lg-ui-card pending-panel" aria-label="Yêu cầu tham gia">
              <div class="pending-panel__header">
                <div class="pending-panel__title">
                  <app-icon name="users" [size]="18" />
                  <h2>Yêu cầu tham gia ({{ pendingParticipants().length }})</h2>
                </div>
                <span class="lg-badge" data-tone="warning">Chờ duyệt</span>
              </div>
              <ul class="pending-list">
                @for (req of pendingParticipants(); track req.id) {
                  <li class="pending-row">
                    <span class="lg-avatar lg-avatar--sm">
                      @if (req.avatar_url) {
                        <img [src]="req.avatar_url" [alt]="memberName(req)" />
                      } @else {
                        {{ memberInitial(req) }}
                      }
                    </span>
                    <div class="pending-meta">
                      <span class="member-name truncate">{{ memberName(req) }}</span>
                      <span class="member-sub">Muốn tham gia phòng</span>
                    </div>
                    <div class="pending-actions">
                      <button
                        type="button"
                        class="lg-btn lg-btn-accent lg-btn-ui pending-btn"
                        (click)="onApproveRequest(req.user_id)"
                        [disabled]="acting()"
                        title="Chấp nhận"
                        aria-label="Chấp nhận yêu cầu"
                      >
                        <app-icon name="check_circle" [size]="15" />
                      </button>
                      <button
                        type="button"
                        class="lg-btn lg-btn-secondary lg-btn-ui pending-btn"
                        (click)="onRejectRequest(req.user_id)"
                        [disabled]="acting()"
                        title="Từ chối"
                        aria-label="Từ chối yêu cầu"
                      >
                        <app-icon name="close" [size]="15" />
                      </button>
                    </div>
                  </li>
                }
              </ul>
            </section>
          }

          @if (isJoined() && incomingTurnSwaps().length > 0) {
            <section class="lg-ui-card pending-panel" aria-label="Yêu cầu đổi vị trí lượt">
              <div class="pending-panel__header">
                <div class="pending-panel__title">
                  <app-icon name="users" [size]="18" />
                  <h2>Yêu cầu đổi vị trí lượt ({{ incomingTurnSwaps().length }})</h2>
                </div>
                <span class="lg-badge" data-tone="info">Chờ xác nhận</span>
              </div>
              <ul class="pending-list">
                @for (swap of incomingTurnSwaps(); track swap.id) {
                  <li class="pending-row">
                    <div class="pending-meta">
                      <span class="member-name">
                        <strong>{{ swap.requester_name }}</strong>
                        (Lượt #{{ swap.requester_turn_order }}) muốn đổi vị trí với bạn
                        (Lượt #{{ swap.target_turn_order }})
                      </span>
                      <span class="member-sub">Chỉ đổi thứ tự khi bạn xác nhận đồng ý</span>
                    </div>
                    <div class="pending-actions">
                      <button
                        type="button"
                        class="lg-btn lg-btn-accent lg-btn-ui pending-btn"
                        (click)="onAcceptTurnSwap(swap.id)"
                        [disabled]="acting()"
                        title="Đồng ý"
                        aria-label="Đồng ý đổi vị trí"
                      >
                        <app-icon name="check_circle" [size]="15" />
                      </button>
                      <button
                        type="button"
                        class="lg-btn lg-btn-secondary lg-btn-ui pending-btn"
                        (click)="onRejectTurnSwap(swap.id)"
                        [disabled]="acting()"
                        title="Từ chối"
                        aria-label="Từ chối đổi vị trí"
                      >
                        <app-icon name="close" [size]="15" />
                      </button>
                    </div>
                  </li>
                }
              </ul>
            </section>
          }

          <div
            class="detail-layout"
            [class.detail-layout--expanded]="sidebarCollapsed()"
          >
            @if (!sidebarCollapsed()) {
              <aside class="lg-ui-card teams-panel">
                <div class="teams-panel__top">
                  <div class="lg-ui-card__header" style="margin-bottom: 0;">
                    <h2>Đội thi &amp; thành viên</h2>
                    <p>{{ currentRoom.teams.length }} đội · {{ currentRoom.participants.length }} thành viên</p>
                  </div>
                  <button
                    type="button"
                    class="team-icon-btn"
                    (click)="sidebarCollapsed.set(true)"
                    title="Thu gọn cột đội thi để mở rộng video"
                    aria-label="Thu gọn cột đội thi"
                  >
                    <app-icon name="panel_left_close" [size]="15" />
                  </button>
                </div>

                <div class="teams-stack">
                  @for (team of previewTeams(); track team.id) {
                    <ng-container
                      [ngTemplateOutlet]="teamCardTemplate"
                      [ngTemplateOutletContext]="{ $implicit: team }"
                    />
                  }
                </div>

                @if (hiddenTeamsCount() > 0) {
                  <button
                    type="button"
                    class="lg-btn lg-btn-secondary lg-btn-ui teams-expand-btn"
                    (click)="openAllTeamsDrawer()"
                  >
                    <app-icon name="users" [size]="15" />
                    <span>
                      Xem tất cả {{ currentRoom.teams.length }} đội (+{{ hiddenTeamsCount() }} đội khác)
                    </span>
                  </button>
                }
              </aside>
            }

            <section class="video-panel">
              @if (currentUserTeam(); as myTeam) {
                <app-livekit-video-call
                  [roomCode]="currentRoom.code"
                  [teamId]="myTeam.id"
                  [teamName]="myTeam.name"
                />
              } @else {
                <div class="lg-ui-card not-joined-card">
                  <app-icon name="users" [size]="28" />
                  <h3>Bạn chưa tham gia đội nào trong phòng này</h3>
                  <p>Hãy chọn một đội ở cột bên trái hoặc nhấn nút Tham gia phòng để bắt đầu gọi video.</p>
                  <button
                    type="button"
                    class="lg-btn lg-btn-accent lg-btn-ui"
                    (click)="onJoinTeam()"
                    [disabled]="acting()"
                  >
                    <app-icon name="door_open" [size]="16" />
                    <span>Tham gia phòng ngay</span>
                  </button>
                </div>
              }
            </section>
          </div>
        }

        @if (showAllTeamsDrawer() && !isRoomClosed()) {
          <div
            class="drawer-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="all-teams-drawer-title"
            (click)="closeAllTeamsDrawerIfBackdrop($event)"
          >
            <aside class="lg-ui-card drawer-panel">
              <div class="drawer-header">
                <div>
                  <h2 id="all-teams-drawer-title">
                    Tất cả đội thi ({{ currentRoom.teams.length }})
                  </h2>
                  <p class="member-sub">{{ currentRoom.participants.length }} thành viên đang tham gia</p>
                </div>
                <button
                  type="button"
                  class="modal-close-btn"
                  aria-label="Đóng"
                  (click)="showAllTeamsDrawer.set(false)"
                >
                  <app-icon name="close" [size]="18" />
                </button>
              </div>

              @if (currentRoom.teams.length > 4) {
                <input
                  type="search"
                  class="lg-input drawer-search"
                  placeholder="Tìm tên đội hoặc thành viên…"
                  [ngModel]="teamSearchQuery()"
                  (ngModelChange)="teamSearchQuery.set($event)"
                />
              }

              <div class="drawer-body">
                @for (team of filteredAllTeams(); track team.id) {
                  <ng-container
                    [ngTemplateOutlet]="teamCardTemplate"
                    [ngTemplateOutletContext]="{ $implicit: team }"
                  />
                } @empty {
                  <p class="member-empty">Không tìm thấy đội phù hợp.</p>
                }
              </div>
            </aside>
          </div>
        }

        @if (kickTarget(); as target) {
          <div
            class="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="kick-member-modal-title"
            (click)="closeKickModalIfBackdrop($event)"
          >
            <div class="lg-ui-card modal-card">
              <div class="modal-header">
                <h2 id="kick-member-modal-title">Loại thành viên khỏi phòng?</h2>
                <button
                  type="button"
                  class="modal-close-btn"
                  aria-label="Đóng"
                  (click)="kickTarget.set(null)"
                  [disabled]="acting()"
                >
                  <app-icon name="close" [size]="18" />
                </button>
              </div>

              <div class="modal-warning" role="alert">
                <app-icon name="error" [size]="18" />
                <p>
                  Thành viên <strong>{{ memberName(target) }}</strong> sẽ bị ngắt kết nối
                  khỏi phòng và cuộc gọi video, đồng thời không thể tự tham gia lại phòng này.
                </p>
              </div>

              <div class="modal-actions">
                <button
                  type="button"
                  class="lg-btn lg-btn-secondary lg-btn-ui"
                  (click)="kickTarget.set(null)"
                  [disabled]="acting()"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  class="lg-btn lg-btn-danger lg-btn-ui"
                  (click)="onConfirmKickMember()"
                  [disabled]="acting()"
                >
                  <app-icon name="logout" [size]="15" />
                  <span>Loại khỏi phòng</span>
                </button>
              </div>
            </div>
          </div>
        }

        @if (showCloseModal()) {
          <div
            class="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="close-room-modal-title"
            (click)="closeModalIfBackdrop($event)"
          >
            <div class="lg-ui-card modal-card">
              <div class="modal-header">
                <h2 id="close-room-modal-title">Tắt phòng hay chỉ rời khỏi cuộc họp?</h2>
                <button
                  type="button"
                  class="modal-close-btn"
                  aria-label="Đóng"
                  (click)="showCloseModal.set(false)"
                  [disabled]="acting()"
                >
                  <app-icon name="close" [size]="18" />
                </button>
              </div>

              <div class="modal-warning" role="alert">
                <app-icon name="error" [size]="18" />
                <p>
                  <strong>Cảnh báo:</strong> Nếu bạn tắt phòng (kết thúc cuộc họp),
                  toàn bộ thành viên đang tham gia (bao gồm cả cuộc gọi video) sẽ ngay
                  lập tức bị thoát khỏi phòng.
                </p>
              </div>

              <div class="modal-actions">
                <button
                  type="button"
                  class="lg-btn lg-btn-secondary lg-btn-ui"
                  (click)="showCloseModal.set(false)"
                  [disabled]="acting()"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  class="lg-btn lg-btn-secondary lg-btn-ui"
                  (click)="onLeaveRoom()"
                  [disabled]="acting()"
                >
                  <app-icon name="logout" [size]="15" />
                  <span>Chỉ rời khỏi phòng</span>
                </button>
                <button
                  type="button"
                  class="lg-btn lg-btn-danger lg-btn-ui"
                  (click)="onCloseRoomForAll()"
                  [disabled]="acting()"
                >
                  <app-icon name="phone_off" [size]="15" />
                  <span>Tắt phòng cho tất cả</span>
                </button>
              </div>
            </div>
          </div>
        }
      }
    </app-shell>
  `,
  styles: `
    .detail-loading, .detail-error, .not-joined-card, .state-card { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 0.75rem; padding: 3rem 1.5rem; }
    .state-card h2, .pending-panel__title h2, .drawer-header h2, .team-card__name, .modal-header h2, .modal-warning p { margin: 0; }
    .state-card p { margin: 0; max-width: 460px; color: rgb(var(--lg-ink-2)); }
    .state-card__icon { display: inline-flex; align-items: center; justify-content: center; width: 3.5rem; height: 3.5rem; border-radius: 9999px; background: rgb(var(--lg-surface-2)); color: rgb(var(--lg-ink)); }
    .state-card__icon--danger { background: rgb(var(--lg-danger) / 0.12); color: rgb(var(--lg-danger-text)); }
    .state-card__actions, .detail-actions, .detail-badges, .pending-actions, .modal-actions { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .state-card__actions { justify-content: center; margin-top: 0.25rem; }
    .detail-header-meta, .teams-panel, .teams-stack, .drawer-body, .team-card__info, .team-rename-form, .pending-list, .member-list, .member-meta, .modal-card { display: flex; flex-direction: column; }
    .detail-header-meta { gap: 0.5rem; }
    .detail-title-row, .pending-panel__title, .team-title-row, .team-rename-actions, .member-actions { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
    .detail-title-row { gap: 0.65rem; }
    .code-box { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.2rem 0.35rem 0.2rem 0.6rem; border-radius: 0.45rem; border: 1px solid var(--lg-hairline-strong); background: rgb(var(--lg-surface-2)); }
    .code-masked { color: rgb(var(--lg-ink)); font-size: 0.875rem; font-weight: 600; letter-spacing: 0.08em; user-select: none; }
    .code-action-btn { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.2rem 0.45rem; border-radius: 0.35rem; border: none; background: transparent; color: rgb(var(--lg-ink-2)); font-size: 0.75rem; font-weight: 500; cursor: pointer; }
    .code-action-btn:hover, .team-icon-btn:hover:not(:disabled), .cohost-toggle-btn:hover:not(:disabled) { background: rgb(var(--lg-surface-3)); color: rgb(var(--lg-ink)); }
    .detail-meta-text { font-size: 0.8125rem; color: rgb(var(--lg-ink-3)); }
    .lg-btn-danger { background: rgb(var(--lg-danger)); color: #fff; border: 1px solid rgb(var(--lg-danger)); }
    .lg-btn-danger:hover:not(:disabled) { filter: brightness(0.92); }
    .detail-alert { display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 1rem; border-radius: 0.5rem; font-size: 0.875rem; margin-bottom: 1rem; color: rgb(var(--lg-danger-text)); background: rgb(var(--lg-danger) / 0.08); border: 1px solid rgb(var(--lg-danger) / 0.25); }
    .pending-panel { padding: 1rem 1.25rem; margin-bottom: 1.25rem; border-color: rgb(var(--lg-warning, 245 158 11) / 0.35); }
    .pending-panel__header, .drawer-header, .modal-header, .team-card__header, .teams-panel__top { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.65rem; }
    .pending-panel__header { align-items: center; margin-bottom: 0.75rem; }
    .pending-panel__title h2 { font-size: 0.95rem; font-weight: 600; }
    .pending-list, .member-list { list-style: none; margin: 0; padding: 0; gap: 0.65rem; }
    .pending-row { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; padding: 0.65rem 0.75rem; border-radius: 0.55rem; background: rgb(var(--lg-surface-2)); border: 1px solid var(--lg-hairline); }
    .pending-meta { display: flex; flex-direction: column; flex: 1 1 160px; min-width: 0; }
    .pending-btn { padding: 0.35rem; width: 2rem; height: 2rem; justify-content: center; }
    .icon-btn-compact { padding: 0.45rem 0.6rem; }
    .team-join-icon-btn { padding: 0.3rem; width: 1.9rem; height: 1.9rem; justify-content: center; flex-shrink: 0; }
    .detail-layout { display: grid; grid-template-columns: 1fr; gap: 1.25rem; }
    @media (min-width: 1024px) { .detail-layout { grid-template-columns: minmax(290px, 340px) minmax(0, 1fr); align-items: start; } .detail-layout--expanded { grid-template-columns: minmax(0, 1fr); } }
    .video-panel { min-width: 0; }
    .teams-panel { padding: 1.125rem; gap: 0.75rem; }
    .teams-expand-btn { width: 100%; justify-content: center; font-size: 0.8rem; }
    .drawer-backdrop, .modal-backdrop { position: fixed; inset: 0; backdrop-filter: blur(2px); display: flex; }
    .drawer-backdrop { z-index: 55; justify-content: flex-end; background: rgb(0 0 0 / 0.45); }
    .drawer-panel { width: min(100%, 420px); height: 100%; border-radius: 0; padding: 1.25rem; display: flex; flex-direction: column; gap: 0.875rem; box-shadow: -12px 0 40px rgb(0 0 0 / 0.3); }
    .drawer-header h2 { font-size: 1.05rem; font-weight: 600; color: rgb(var(--lg-ink)); }
    .drawer-search { font-size: 0.82rem; padding: 0.45rem 0.7rem; }
    .drawer-body { flex: 1; overflow-y: auto; gap: 0.75rem; padding-right: 0.25rem; }
    .teams-stack { gap: 0.75rem; }
    .team-card { padding: 0.875rem; border-radius: 0.65rem; background: rgb(var(--lg-surface-2)); border: 1px solid var(--lg-hairline); }
    .team-card--mine { border-color: rgb(var(--lg-accent) / 0.45); }
    .team-card__header { margin-bottom: 0.65rem; }
    .team-card__info { gap: 0.2rem; min-width: 0; flex: 1; }
    .team-manage-btns { display: inline-flex; align-items: center; gap: 0.25rem; }
    .team-icon-btn, .cohost-toggle-btn { display: inline-flex; align-items: center; justify-content: center; padding: 0.25rem; border-radius: 0.35rem; border: 1px solid var(--lg-hairline-strong); background: rgb(var(--lg-surface-1)); color: rgb(var(--lg-ink-2)); cursor: pointer; }
    .team-icon-btn:disabled, .cohost-toggle-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .team-rename-form { gap: 0.35rem; }
    .team-rename-input { padding: 0.3rem 0.5rem; font-size: 0.8125rem; }
    .team-mini-btn { padding: 0.25rem; width: 1.85rem; height: 1.85rem; justify-content: center; }
    .team-card__name { font-size: 0.9rem; font-weight: 600; color: rgb(var(--lg-ink)); }
    .team-card__count { font-size: 0.75rem; color: rgb(var(--lg-ink-3)); }
    .member-row { display: flex; align-items: flex-start; gap: 0.6rem; }
    .member-meta { gap: 0.2rem; min-width: 0; flex: 1; }
    .member-name-row { display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; flex-wrap: wrap; }
    .member-name { font-size: 0.8125rem; font-weight: 500; color: rgb(var(--lg-ink)); }
    .role-badge { font-size: 0.7rem; flex-shrink: 0; }
    .member-sub { font-size: 0.72rem; color: rgb(var(--lg-ink-3)); }
    .member-actions { gap: 0.35rem; margin-top: 0.15rem; }
    .swap-pending-hint { font-size: 0.7rem; color: rgb(var(--lg-ink-3)); font-style: italic; }
    .swap-accept-btn { border-color: rgb(var(--lg-accent) / 0.5); color: rgb(var(--lg-accent)); }
    .kick-member-btn { border-color: rgb(var(--lg-danger) / 0.35); color: rgb(var(--lg-danger-text)); }
    .kick-member-btn:hover:not(:disabled) { background: rgb(var(--lg-danger) / 0.1); color: rgb(var(--lg-danger-text)); }
    .member-empty { font-size: 0.8rem; color: rgb(var(--lg-ink-3)); font-style: italic; }
    .modal-backdrop { z-index: 60; align-items: center; justify-content: center; padding: 1rem; background: rgb(0 0 0 / 0.55); }
    .modal-card { width: 100%; max-width: 500px; padding: 1.5rem; gap: 1rem; box-shadow: 0 20px 50px rgb(0 0 0 / 0.35); }
    .modal-header h2 { font-size: 1.125rem; font-weight: 600; color: rgb(var(--lg-ink)); }
    .modal-close-btn { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; border-radius: 0.45rem; border: none; background: transparent; color: rgb(var(--lg-ink-2)); cursor: pointer; }
    .modal-close-btn:hover:not(:disabled) { background: rgb(var(--lg-surface-2)); color: rgb(var(--lg-ink)); }
    .modal-warning { display: flex; align-items: flex-start; gap: 0.65rem; padding: 0.875rem 1rem; border-radius: 0.55rem; color: rgb(var(--lg-danger-text)); background: rgb(var(--lg-danger) / 0.08); border: 1px solid rgb(var(--lg-danger) / 0.28); font-size: 0.875rem; line-height: 1.45; }
    .modal-actions { justify-content: flex-end; margin-top: 0.25rem; }
  `,
})
export class RoomDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  private readonly roomApi = inject(RoomApiService);
  private readonly roomRealtime = inject(RoomRealtimeService);
  private readonly authService = inject(AuthService);

  private disconnectWs: (() => void) | null = null;
  private connectedWsCode: string | null = null;
  private isRefreshInFlight = false;
  private pendingRefreshAfterInFlight = false;

  readonly code = signal<string>('');
  readonly roomId = signal<number | null>(null);
  readonly showRoomCode = signal(false);
  readonly room = signal<RoomDetail | null>(null);
  readonly loading = signal(true);
  readonly acting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly copied = signal(false);
  readonly showCloseModal = signal(false);
  readonly kickTarget = signal<RoomParticipant | null>(null);
  readonly showAllTeamsDrawer = signal(false);
  readonly sidebarCollapsed = signal(false);
  readonly teamSearchQuery = signal('');
  readonly editingTeamId = signal<number | null>(null);
  readonly editingTeamName = signal<string>('');

  private readonly visibleTeamsLimit = 2;

  readonly orderedTeams = computed<TeamInfo[]>(() => {
    const r = this.room();
    if (!r) return [];
    const myTeamId = r.current_user_team_id;
    if (!myTeamId) return r.teams;
    const mine = r.teams.filter((t) => t.id === myTeamId);
    const others = r.teams.filter((t) => t.id !== myTeamId);
    return [...mine, ...others];
  });

  readonly previewTeams = computed<TeamInfo[]>(() => {
    return this.orderedTeams().slice(0, this.visibleTeamsLimit);
  });

  readonly hiddenTeamsCount = computed<number>(() => {
    return Math.max(0, this.orderedTeams().length - this.previewTeams().length);
  });

  readonly filteredAllTeams = computed<TeamInfo[]>(() => {
    const q = this.teamSearchQuery().trim().toLowerCase();
    const all = this.orderedTeams();
    if (!q) return all;
    return all.filter((team) => {
      if (team.name.toLowerCase().includes(q)) return true;
      return this.participantsOfTeam(team.id).some((m) =>
        this.memberName(m).toLowerCase().includes(q)
      );
    });
  });

  readonly currentUserTeam = computed<TeamInfo | null>(() => {
    const r = this.room();
    if (!r || !r.current_user_team_id) return null;
    return r.teams.find((t) => t.id === r.current_user_team_id) ?? null;
  });

  readonly isHost = computed<boolean>(() => {
    const r = this.room();
    if (!r) return false;
    const myUserId = this.authService.user()?.id;
    return (
      (myUserId != null && r.host_id === myUserId) ||
      r.current_user_role === 'HOST'
    );
  });

  readonly canManageRequests = computed<boolean>(() => {
    const r = this.room();
    if (!r) return false;
    return this.isHost() || r.current_user_role === 'CO_HOST';
  });

  readonly isJoined = computed<boolean>(() => {
    return this.room()?.current_user_status === 'JOINED';
  });

  readonly isPending = computed<boolean>(() => {
    return this.room()?.current_user_status === 'PENDING';
  });

  readonly isRejected = computed<boolean>(() => {
    return this.room()?.current_user_status === 'REJECTED';
  });

  readonly isKicked = computed<boolean>(() => {
    return this.room()?.current_user_status === 'KICKED';
  });

  readonly isRoomClosed = computed<boolean>(() => {
    const status = this.room()?.status;
    return status === 'CANCELLED' || status === 'FINISHED';
  });

  readonly pendingParticipants = computed<RoomParticipant[]>(() => {
    return this.room()?.pending_participants ?? [];
  });

  readonly currentUserId = computed<number | null>(() => {
    return this.authService.user()?.id ?? null;
  });

  readonly incomingTurnSwaps = computed<TurnSwapRequest[]>(() => {
    const uid = this.currentUserId();
    if (uid == null) return [];
    return (this.room()?.turn_swap_requests ?? []).filter(
      (r) => r.target_user_id === uid
    );
  });

  readonly outgoingTurnSwaps = computed<TurnSwapRequest[]>(() => {
    const uid = this.currentUserId();
    if (uid == null) return [];
    return (this.room()?.turn_swap_requests ?? []).filter(
      (r) => r.requester_user_id === uid
    );
  });

  ngOnInit(): void {
    const paramRef =
      this.route.snapshot.paramMap.get('roomRef')?.trim() ??
      this.route.snapshot.paramMap.get('code')?.trim() ??
      '';
    void this.loadRoom(paramRef);
  }

  ngOnDestroy(): void {
    this.disconnectRealtime();
    this.titleService.setTitle('CodeRelay');
  }

  participantsOfTeam(teamId: number): RoomParticipant[] {
    return (this.room()?.participants ?? [])
      .filter((p) => p.team_id === teamId)
      .sort((a, b) => (a.turn_order ?? 999) - (b.turn_order ?? 999));
  }

  outgoingSwapTo(userId: number): TurnSwapRequest | null {
    return this.outgoingTurnSwaps().find((r) => r.target_user_id === userId) ?? null;
  }

  incomingSwapFrom(userId: number): TurnSwapRequest | null {
    return this.incomingTurnSwaps().find((r) => r.requester_user_id === userId) ?? null;
  }

  canKickMember(member: RoomParticipant): boolean {
    if (this.isRoomClosed() || !this.isJoined()) return false;
    if (member.user_id === this.currentUserId()) return false;
    if (member.role === 'HOST') return false;
    if (this.isHost()) return true;
    return this.room()?.current_user_role === 'CO_HOST' && member.role !== 'CO_HOST';
  }

  closeKickModalIfBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.acting()) {
      this.kickTarget.set(null);
    }
  }

  memberName(member: RoomParticipant): string {
    return member.display_name || member.username || `User #${member.user_id}`;
  }

  memberInitial(member: RoomParticipant): string {
    const name = this.memberName(member).trim();
    return name ? name.charAt(0).toUpperCase() : 'U';
  }

  roleLabel(role: ParticipantRole): string {
    switch (role) {
      case 'HOST':
        return 'Chủ phòng';
      case 'CO_HOST':
        return 'Đồng tổ chức';
      case 'CAPTAIN':
        return 'Đội trưởng';
      default:
        return 'Thành viên';
    }
  }

  roleBadgeTone(role: ParticipantRole): string {
    switch (role) {
      case 'HOST':
        return 'info';
      case 'CO_HOST':
        return 'warning';
      case 'CAPTAIN':
        return 'success';
      default:
        return 'neutral';
    }
  }

  async copyCode(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins
    }
  }

  openCloseModal(): void {
    this.showCloseModal.set(true);
  }

  openAllTeamsDrawer(): void {
    this.teamSearchQuery.set('');
    this.showAllTeamsDrawer.set(true);
  }

  closeAllTeamsDrawerIfBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.showAllTeamsDrawer.set(false);
    }
  }

  closeModalIfBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.acting()) {
      this.showCloseModal.set(false);
    }
  }

  async loadRoom(ref: string): Promise<void> {
    if (!ref) {
      this.errorMessage.set('Đường dẫn phòng không hợp lệ.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    const isNumericId = /^\d+$/.test(ref);

    try {
      const response = isNumericId
        ? await this.roomApi.getRoomById(Number(ref))
        : await this.roomApi.getRoomByCode(ref.toUpperCase());
      let loaded = response.data;
      const myUserId = this.authService.user()?.id;
      const isActiveRoom = loaded.status === 'WAITING' || loaded.status === 'IN_PROGRESS';
      const status = loaded.current_user_status;
      const alreadyJoined =
        status === 'JOINED' || loaded.participants.some((p) => p.user_id === myUserId);

      if (
        isActiveRoom &&
        !alreadyJoined &&
        status !== 'PENDING' &&
        status !== 'REJECTED' &&
        status !== 'KICKED'
      ) {
        try {
          const joinRes = await this.roomApi.joinRoom({ code: loaded.code });
          loaded = joinRes.data;
        } catch (joinErr) {
          this.errorMessage.set(
            extractErrorMessage(joinErr, 'Không thể gửi yêu cầu tham gia phòng.')
          );
        }
      }

      this.roomId.set(loaded.id);
      this.code.set(loaded.code);
      this.room.set(loaded);
      this.titleService.setTitle(`${loaded.name} · CodeRelay`);

      if (!isNumericId && loaded.id) {
        void this.router.navigate(['/rooms', loaded.id], { replaceUrl: true });
      }

      this.syncRealtimeConnection();
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không tìm thấy phòng hoặc lỗi máy chủ.'));
      this.disconnectRealtime();
    } finally {
      this.loading.set(false);
    }
  }

  async onJoinTeam(teamId?: number): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.joinRoom({
        code: current.code,
        team_id: teamId ?? null,
      });
      this.room.set(response.data);
      this.syncRealtimeConnection();
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể tham gia đội thi này.'));
    } finally {
      this.acting.set(false);
    }
  }

  async onApproveRequest(targetUserId: number): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.approveJoinRequest(current.code, targetUserId);
      this.room.set(response.data);
      this.syncRealtimeConnection();
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể chấp nhận yêu cầu tham gia.'));
    } finally {
      this.acting.set(false);
    }
  }

  async onRejectRequest(targetUserId: number): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.rejectJoinRequest(current.code, targetUserId);
      this.room.set(response.data);
      this.syncRealtimeConnection();
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể từ chối yêu cầu tham gia.'));
    } finally {
      this.acting.set(false);
    }
  }

  async onToggleCoHost(member: RoomParticipant): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    const nextCoHost = member.role !== 'CO_HOST';
    try {
      const response = await this.roomApi.updateCoHost(
        current.code,
        member.user_id,
        nextCoHost
      );
      this.room.set(response.data);
    } catch (error) {
      this.errorMessage.set(
        extractErrorMessage(error, 'Không thể cập nhật quyền đồng tổ chức.')
      );
    } finally {
      this.acting.set(false);
    }
  }

  async onConfirmKickMember(): Promise<void> {
    const current = this.room();
    const target = this.kickTarget();
    if (!current || !target || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    this.kickTarget.set(null);
    try {
      const response = await this.roomApi.kickParticipant(current.code, target.user_id);
      this.room.set(response.data);
      this.syncRealtimeConnection();
    } catch (error) {
      this.errorMessage.set(
        extractErrorMessage(error, 'Không thể loại thành viên khỏi phòng.')
      );
    } finally {
      this.acting.set(false);
    }
  }

  startRenameTeam(team: TeamInfo): void {
    this.editingTeamId.set(team.id);
    this.editingTeamName.set(team.name);
  }

  cancelRenameTeam(): void {
    this.editingTeamId.set(null);
    this.editingTeamName.set('');
  }

  async onSaveTeamName(teamId: number): Promise<void> {
    const current = this.room();
    const trimmed = this.editingTeamName().trim();
    if (!current || !trimmed || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.renameTeam(current.code, teamId, trimmed);
      this.room.set(response.data);
      this.cancelRenameTeam();
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể đổi tên đội.'));
    } finally {
      this.acting.set(false);
    }
  }

  async onRequestTurnSwap(targetUserId: number): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.requestTurnSwap(current.code, targetUserId);
      this.room.set(response.data);
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể gửi yêu cầu đổi vị trí.'));
    } finally {
      this.acting.set(false);
    }
  }

  async onAcceptTurnSwap(requestId: string): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.acceptTurnSwap(current.code, requestId);
      this.room.set(response.data);
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể xác nhận đổi vị trí.'));
    } finally {
      this.acting.set(false);
    }
  }

  async onRejectTurnSwap(requestId: string): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.rejectTurnSwap(current.code, requestId);
      this.room.set(response.data);
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể từ chối yêu cầu đổi vị trí.'));
    } finally {
      this.acting.set(false);
    }
  }

  async onCancelTurnSwap(requestId: string): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    try {
      const response = await this.roomApi.cancelTurnSwap(current.code, requestId);
      this.room.set(response.data);
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể hủy yêu cầu đổi vị trí.'));
    } finally {
      this.acting.set(false);
    }
  }

  async onLeaveRoom(): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    this.showCloseModal.set(false);
    this.disconnectRealtime();
    try {
      await this.roomApi.leaveRoom(current.code);
      await this.router.navigateByUrl('/rooms');
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể rời phòng.'));
      this.syncRealtimeConnection();
    } finally {
      this.acting.set(false);
    }
  }

  async onCloseRoomForAll(): Promise<void> {
    const current = this.room();
    if (!current || this.acting()) return;
    this.acting.set(true);
    this.errorMessage.set(null);
    this.showCloseModal.set(false);
    this.disconnectRealtime();
    try {
      await this.roomApi.closeRoom(current.code);
      await this.router.navigateByUrl('/rooms');
    } catch (error) {
      this.errorMessage.set(extractErrorMessage(error, 'Không thể tắt phòng.'));
      this.syncRealtimeConnection();
    } finally {
      this.acting.set(false);
    }
  }

  private syncRealtimeConnection(): void {
    const r = this.room();
    if (!r) {
      this.disconnectRealtime();
      return;
    }

    const isActive = r.status === 'WAITING' || r.status === 'IN_PROGRESS';
    const shouldConnect =
      isActive &&
      (r.current_user_status === 'JOINED' || r.current_user_status === 'PENDING');

    if (!shouldConnect) {
      this.disconnectRealtime();
      return;
    }

    if (this.disconnectWs && this.connectedWsCode === r.code) {
      return;
    }

    this.disconnectRealtime();
    this.connectedWsCode = r.code;
    this.disconnectWs = this.roomRealtime.connectRoom(
      r.code,
      (event) => {
        if (event.type === 'ROOM_UPDATED') {
          void this.refreshRoomSilently();
        }
      },
      () => {
        void this.refreshRoomSilently();
      }
    );
  }

  private disconnectRealtime(): void {
    if (this.disconnectWs) {
      this.disconnectWs();
      this.disconnectWs = null;
    }
    this.connectedWsCode = null;
    this.pendingRefreshAfterInFlight = false;
  }

  private async refreshRoomSilently(): Promise<void> {
    const id = this.roomId();
    const currentCode = this.code();
    if (!id && !currentCode) return;
    if (this.isRefreshInFlight || this.acting()) {
      this.pendingRefreshAfterInFlight = true;
      return;
    }

    this.isRefreshInFlight = true;
    try {
      const response = id
        ? await this.roomApi.getRoomById(id)
        : await this.roomApi.getRoomByCode(currentCode);
      this.room.set(response.data);
      this.titleService.setTitle(`${response.data.name} · CodeRelay`);
      this.syncRealtimeConnection();
    } catch {
      // Keep current view on transient refresh error
    } finally {
      this.isRefreshInFlight = false;
      if (this.pendingRefreshAfterInFlight) {
        this.pendingRefreshAfterInFlight = false;
        void this.refreshRoomSilently();
      }
    }
  }
}

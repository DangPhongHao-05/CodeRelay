export type RoomMode = 'PRACTICE' | 'COMPETITION';
export type RoomStatus = 'WAITING' | 'IN_PROGRESS' | 'FINISHED' | 'CANCELLED';
export type DifficultyFilter = 'EASY' | 'MEDIUM' | 'HARD' | 'MIXED';
export type ParticipantRole = 'HOST' | 'CO_HOST' | 'CAPTAIN' | 'MEMBER';
export type ParticipantStatus = 'PENDING' | 'JOINED' | 'REJECTED' | 'LEFT' | 'KICKED';

export interface RoomParticipant {
  id: number;
  user_id: number;
  team_id: number | null;
  username?: string;
  display_name?: string;
  avatar_url?: string;
  role: ParticipantRole;
  turn_order?: number | null;
  is_ready: boolean;
  status: ParticipantStatus;
  joined_at: string;
}

export interface TeamInfo {
  id: number;
  room_id: number;
  name: string;
  livekit_room_name: string;
  member_count: number;
  created_at: string;
}

export interface TurnSwapRequest {
  id: string;
  team_id: number;
  requester_user_id: number;
  requester_name: string;
  requester_turn_order?: number | null;
  target_user_id: number;
  target_name: string;
  target_turn_order?: number | null;
  created_at: string;
}

export interface RoomDetail {
  id: number;
  code: string;
  name: string;
  host_id: number | null;
  mode: RoomMode;
  status: RoomStatus;
  difficulty_filter: DifficultyFilter;
  turn_duration_seconds: number;
  match_duration_seconds: number;
  max_teams: number;
  max_members_per_team: number;
  is_private: boolean;
  started_at?: string | null;
  ended_at?: string | null;
  created_at: string;
  teams: TeamInfo[];
  participants: RoomParticipant[];
  pending_participants?: RoomParticipant[];
  turn_swap_requests?: TurnSwapRequest[];
  current_user_team_id?: number | null;
  current_user_role?: ParticipantRole | null;
  current_user_status?: ParticipantStatus | null;
}

export interface CreateRoomRequest {
  name: string;
  mode: RoomMode;
  difficulty_filter: DifficultyFilter;
  turn_duration_seconds: number;
  match_duration_seconds: number;
  max_teams: number;
  max_members_per_team: number;
  is_private: boolean;
  team_name?: string;
}

export interface JoinRoomRequest {
  code: string;
  team_id?: number | null;
}

export interface LiveKitTokenResponse {
  token: string;
  ws_url: string;
  livekit_room_name: string;
  identity: string;
  participant_name: string;
  team_id: number;
  team_name: string;
}

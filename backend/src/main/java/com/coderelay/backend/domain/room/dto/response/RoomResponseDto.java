package com.coderelay.backend.domain.room.dto.response;

import com.coderelay.backend.common.annotation.DTO;
import com.coderelay.backend.domain.room.entity.Room;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.Instant;
import java.util.List;

@JsonPropertyOrder(value = {
		"id",
		"code",
		"name",
		"host_id",
		"mode",
		"status",
		"difficulty_filter",
		"turn_duration_seconds",
		"match_duration_seconds",
		"max_teams",
		"max_members_per_team",
		"is_private",
		"started_at",
		"ended_at",
		"created_at",
		"teams",
		"participants",
		"pending_participants",
		"turn_swap_requests",
		"current_user_team_id",
		"current_user_role",
		"current_user_status"
})
@JsonInclude(value = JsonInclude.Include.NON_NULL)
@FieldDefaults(level = AccessLevel.PRIVATE)
@Setter
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@DTO
public class RoomResponseDto {

	@JsonProperty(value = "id")
	Long id;

	@JsonProperty(value = "code")
	String code;

	@JsonProperty(value = "name")
	String name;

	@JsonProperty(value = "host_id")
	Long hostId;

	@JsonProperty(value = "mode")
	Room.Mode mode;

	@JsonProperty(value = "status")
	Room.Status status;

	@JsonProperty(value = "difficulty_filter")
	Room.DifficultyFilter difficultyFilter;

	@JsonProperty(value = "turn_duration_seconds")
	Integer turnDurationSeconds;

	@JsonProperty(value = "match_duration_seconds")
	Integer matchDurationSeconds;

	@JsonProperty(value = "max_teams")
	Integer maxTeams;

	@JsonProperty(value = "max_members_per_team")
	Integer maxMembersPerTeam;

	@JsonProperty(value = "is_private")
	Boolean isPrivate;

	@JsonProperty(value = "started_at")
	Instant startedAt;

	@JsonProperty(value = "ended_at")
	Instant endedAt;

	@JsonProperty(value = "created_at")
	Instant createdAt;

	@JsonProperty(value = "teams")
	List<TeamResponseDto> teams;

	@JsonProperty(value = "participants")
	List<RoomParticipantResponseDto> participants;

	@JsonProperty(value = "pending_participants")
	List<RoomParticipantResponseDto> pendingParticipants;

	@JsonProperty(value = "turn_swap_requests")
	List<TurnSwapRequestResponseDto> turnSwapRequests;

	@JsonProperty(value = "current_user_team_id")
	Long currentUserTeamId;

	@JsonProperty(value = "current_user_role")
	RoomParticipant.Role currentUserRole;

	@JsonProperty(value = "current_user_status")
	RoomParticipant.Status currentUserStatus;

}

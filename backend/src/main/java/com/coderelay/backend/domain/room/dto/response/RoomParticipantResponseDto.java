package com.coderelay.backend.domain.room.dto.response;

import com.coderelay.backend.common.annotation.DTO;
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

@JsonPropertyOrder(value = {
		"id",
		"user_id",
		"team_id",
		"username",
		"display_name",
		"avatar_url",
		"role",
		"turn_order",
		"is_ready",
		"status",
		"joined_at"
})
@JsonInclude(value = JsonInclude.Include.NON_NULL)
@FieldDefaults(level = AccessLevel.PRIVATE)
@Setter
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@DTO
public class RoomParticipantResponseDto {

	@JsonProperty(value = "id")
	Long id;

	@JsonProperty(value = "user_id")
	Long userId;

	@JsonProperty(value = "team_id")
	Long teamId;

	@JsonProperty(value = "username")
	String username;

	@JsonProperty(value = "display_name")
	String displayName;

	@JsonProperty(value = "avatar_url")
	String avatarUrl;

	@JsonProperty(value = "role")
	RoomParticipant.Role role;

	@JsonProperty(value = "turn_order")
	Integer turnOrder;

	@JsonProperty(value = "is_ready")
	Boolean isReady;

	@JsonProperty(value = "status")
	RoomParticipant.Status status;

	@JsonProperty(value = "joined_at")
	Instant joinedAt;

}

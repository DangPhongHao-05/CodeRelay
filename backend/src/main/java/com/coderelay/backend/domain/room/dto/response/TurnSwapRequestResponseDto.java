package com.coderelay.backend.domain.room.dto.response;

import com.coderelay.backend.common.annotation.DTO;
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
		"team_id",
		"requester_user_id",
		"requester_name",
		"requester_turn_order",
		"target_user_id",
		"target_name",
		"target_turn_order",
		"created_at"
})
@JsonInclude(value = JsonInclude.Include.NON_NULL)
@FieldDefaults(level = AccessLevel.PRIVATE)
@Setter
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@DTO
public class TurnSwapRequestResponseDto {

	@JsonProperty(value = "id")
	String id;

	@JsonProperty(value = "team_id")
	Long teamId;

	@JsonProperty(value = "requester_user_id")
	Long requesterUserId;

	@JsonProperty(value = "requester_name")
	String requesterName;

	@JsonProperty(value = "requester_turn_order")
	Integer requesterTurnOrder;

	@JsonProperty(value = "target_user_id")
	Long targetUserId;

	@JsonProperty(value = "target_name")
	String targetName;

	@JsonProperty(value = "target_turn_order")
	Integer targetTurnOrder;

	@JsonProperty(value = "created_at")
	Instant createdAt;

}

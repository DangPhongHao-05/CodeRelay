package com.coderelay.backend.domain.livekit.dto.response;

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

@JsonPropertyOrder(value = {
		"token",
		"ws_url",
		"livekit_room_name",
		"identity",
		"participant_name",
		"team_id",
		"team_name"
})
@JsonInclude(value = JsonInclude.Include.NON_NULL)
@FieldDefaults(level = AccessLevel.PRIVATE)
@Setter
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@DTO
public class LiveKitTokenResponseDto {

	@JsonProperty(value = "token")
	String token;

	@JsonProperty(value = "ws_url")
	String wsUrl;

	@JsonProperty(value = "livekit_room_name")
	String livekitRoomName;

	@JsonProperty(value = "identity")
	String identity;

	@JsonProperty(value = "participant_name")
	String participantName;

	@JsonProperty(value = "team_id")
	Long teamId;

	@JsonProperty(value = "team_name")
	String teamName;

}

package com.coderelay.backend.domain.livekit.dto.request;

import com.coderelay.backend.common.annotation.DTO;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@FieldDefaults(level = AccessLevel.PRIVATE)
@Setter
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@DTO
public final class LiveKitTokenRequestDto {

	@JsonProperty(value = "room_code")
	String roomCode;

	@JsonProperty(value = "team_id")
	Long teamId;

}

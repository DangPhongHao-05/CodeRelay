package com.coderelay.backend.domain.room.dto.request;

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
public final class JoinRoomRequestDto {

	@JsonProperty(value = "code")
	String code;

	@JsonProperty(value = "team_id")
	Long teamId;

}

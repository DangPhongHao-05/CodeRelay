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
		"room_id",
		"name",
		"livekit_room_name",
		"member_count",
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
public class TeamResponseDto {

	@JsonProperty(value = "id")
	Long id;

	@JsonProperty(value = "room_id")
	Long roomId;

	@JsonProperty(value = "name")
	String name;

	@JsonProperty(value = "livekit_room_name")
	String livekitRoomName;

	@JsonProperty(value = "member_count")
	Integer memberCount;

	@JsonProperty(value = "created_at")
	Instant createdAt;

}

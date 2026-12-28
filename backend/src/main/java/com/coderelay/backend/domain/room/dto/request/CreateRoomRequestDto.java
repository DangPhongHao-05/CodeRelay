package com.coderelay.backend.domain.room.dto.request;

import com.coderelay.backend.common.annotation.DTO;
import com.coderelay.backend.domain.room.entity.Room;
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
public final class CreateRoomRequestDto {

	@JsonProperty(value = "name")
	String name;

	@JsonProperty(value = "mode")
	Room.Mode mode;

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

	@JsonProperty(value = "team_name")
	String teamName;

}

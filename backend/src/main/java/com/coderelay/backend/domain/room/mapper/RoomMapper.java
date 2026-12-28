package com.coderelay.backend.domain.room.mapper;

import com.coderelay.backend.config.MapStructConfig;
import com.coderelay.backend.domain.room.dto.response.RoomParticipantResponseDto;
import com.coderelay.backend.domain.room.dto.response.RoomResponseDto;
import com.coderelay.backend.domain.room.dto.response.TeamResponseDto;
import com.coderelay.backend.domain.room.entity.Room;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.coderelay.backend.domain.room.entity.Team;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(config = MapStructConfig.class)
public interface RoomMapper {

	@Mapping(target = "teams", ignore = true)
	@Mapping(target = "participants", ignore = true)
	@Mapping(target = "pendingParticipants", ignore = true)
	@Mapping(target = "turnSwapRequests", ignore = true)
	@Mapping(target = "currentUserTeamId", ignore = true)
	@Mapping(target = "currentUserRole", ignore = true)
	@Mapping(target = "currentUserStatus", ignore = true)
	RoomResponseDto toRoomResponseDto(Room room);

	@Mapping(target = "memberCount", ignore = true)
	TeamResponseDto toTeamResponseDto(Team team);

	@Mapping(target = "username", ignore = true)
	@Mapping(target = "displayName", ignore = true)
	@Mapping(target = "avatarUrl", ignore = true)
	RoomParticipantResponseDto toParticipantResponseDto(RoomParticipant participant);

}

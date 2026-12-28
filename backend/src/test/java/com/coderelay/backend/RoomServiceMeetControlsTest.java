package com.coderelay.backend;

import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.domain.auth.internal.repository.UserRepository;
import com.coderelay.backend.domain.room.dto.request.JoinRoomRequestDto;
import com.coderelay.backend.domain.room.dto.response.RoomResponseDto;
import com.coderelay.backend.domain.room.dto.response.TeamResponseDto;
import com.coderelay.backend.domain.room.entity.Room;
import com.coderelay.backend.domain.room.entity.RoomParticipant;
import com.coderelay.backend.domain.room.entity.Team;
import com.coderelay.backend.domain.room.mapper.RoomMapper;
import com.coderelay.backend.domain.room.repository.RoomParticipantRepository;
import com.coderelay.backend.domain.room.repository.RoomRepository;
import com.coderelay.backend.domain.room.service.RoomEventPublisher;
import com.coderelay.backend.domain.room.service.RoomParticipantService;
import com.coderelay.backend.domain.room.service.RoomService;
import com.coderelay.backend.domain.room.service.TeamService;
import com.coderelay.backend.domain.room.service.TurnSwapRequestService;
import com.coderelay.backend.domain.room.websocket.RoomWebSocketHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomServiceMeetControlsTest {

	@Mock
	RoomParticipantRepository participantRepository;

	@Mock
	RoomRepository roomRepository;

	@Mock
	TeamService teamService;

	@Mock
	UserRepository userRepository;

	@Mock
	RoomMapper roomMapper;

	@Mock
	RoomWebSocketHandler wsHandler;

	RoomParticipantService participantService;
	RoomService roomService;

	Room privateRoom;
	Room publicRoom;
	Team teamA;

	@BeforeEach
	void setUp() {
		participantService = new RoomParticipantService(participantRepository);
		roomService = new RoomService(
				roomRepository,
				teamService,
				participantService,
				new TurnSwapRequestService(),
				new RoomEventPublisher(wsHandler),
				userRepository,
				roomMapper
		);

		privateRoom = Room.builder()
				.id(1L)
				.code("PRIV1234")
				.name("Private Room")
				.hostId(100L)
				.status(Room.Status.WAITING)
				.isPrivate(true)
				.maxTeams(1)
				.maxMembersPerTeam(4)
				.build();

		publicRoom = Room.builder()
				.id(2L)
				.code("PUBL1234")
				.name("Public Room")
				.hostId(100L)
				.status(Room.Status.WAITING)
				.isPrivate(false)
				.maxTeams(1)
				.maxMembersPerTeam(4)
				.build();

		teamA = Team.builder()
				.id(10L)
				.roomId(1L)
				.name("Team A")
				.livekitRoomName("lk-team-a")
				.build();

		lenient().when(participantRepository.save(any(RoomParticipant.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));
		lenient().when(roomRepository.save(any(Room.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));
		lenient().when(roomMapper.toTeamResponseDto(any(Team.class)))
				.thenAnswer(invocation -> {
					Team t = invocation.getArgument(0);
					return TeamResponseDto.builder()
							.id(t.getId())
							.roomId(t.getRoomId())
							.name(t.getName())
							.livekitRoomName(t.getLivekitRoomName())
							.build();
				});
		lenient().when(roomMapper.toRoomResponseDto(any(Room.class)))
				.thenAnswer(invocation -> {
					Room r = invocation.getArgument(0);
					return RoomResponseDto.builder()
							.id(r.getId())
							.code(r.getCode())
							.name(r.getName())
							.hostId(r.getHostId())
							.status(r.getStatus())
							.isPrivate(r.getIsPrivate())
							.endedAt(r.getEndedAt())
							.build();
				});
	}

	@Test
	void joinRoom_privateRoomSetsPending_publicRoomSetsJoined() {
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.empty());
		RoomParticipant pending = participantService.joinRoom(privateRoom, 200L, null, List.of(teamA));
		assertEquals(RoomParticipant.Status.PENDING, pending.getStatus());
		assertEquals(RoomParticipant.Role.MEMBER, pending.getRole());

		when(participantRepository.findByRoomIdAndUserId(2L, 200L)).thenReturn(Optional.empty());
		when(participantRepository.countByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED)).thenReturn(1L);
		when(participantRepository.findByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED)).thenReturn(List.of());
		RoomParticipant joined = participantService.joinRoom(publicRoom, 200L, null, List.of(teamA));
		assertEquals(RoomParticipant.Status.JOINED, joined.getStatus());
		assertEquals(RoomParticipant.Role.MEMBER, joined.getRole());
	}

	@Test
	void approveAndRejectJoinRequest_hostAndCoHostAllowed_memberForbidden() {
		RoomParticipant pendingUser = RoomParticipant.builder()
				.id(2L)
				.roomId(1L)
				.userId(200L)
				.role(RoomParticipant.Role.MEMBER)
				.status(RoomParticipant.Status.PENDING)
				.build();
		RoomParticipant coHost = RoomParticipant.builder()
				.id(3L)
				.roomId(1L)
				.userId(150L)
				.teamId(10L)
				.role(RoomParticipant.Role.CO_HOST)
				.status(RoomParticipant.Status.JOINED)
				.build();
		RoomParticipant member = RoomParticipant.builder()
				.id(4L)
				.roomId(1L)
				.userId(300L)
				.teamId(10L)
				.role(RoomParticipant.Role.MEMBER)
				.status(RoomParticipant.Status.JOINED)
				.build();

		when(participantRepository.findByRoomIdAndUserId(1L, 150L)).thenReturn(Optional.of(coHost));
		when(participantRepository.findByRoomIdAndUserId(1L, 300L)).thenReturn(Optional.of(member));
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.of(pendingUser));
		when(participantRepository.countByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED)).thenReturn(2L);
		when(participantRepository.findByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED)).thenReturn(List.of(coHost, member));

		GlobalException memberApproveEx = assertThrows(
				GlobalException.class,
				() -> participantService.approveJoinRequest(privateRoom, 300L, 200L, List.of(teamA))
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), memberApproveEx.getCode());

		GlobalException memberRejectEx = assertThrows(
				GlobalException.class,
				() -> participantService.rejectJoinRequest(privateRoom, 300L, 200L)
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), memberRejectEx.getCode());

		RoomParticipant approved = participantService.approveJoinRequest(privateRoom, 150L, 200L, List.of(teamA));
		assertEquals(RoomParticipant.Status.JOINED, approved.getStatus());
		assertEquals(10L, approved.getTeamId());

		// Reset to PENDING and verify HOST can reject
		pendingUser.setStatus(RoomParticipant.Status.PENDING);
		participantService.rejectJoinRequest(privateRoom, 100L, 200L);
		assertEquals(RoomParticipant.Status.REJECTED, pendingUser.getStatus());
	}

	@Test
	void setCoHost_onlyHostAllowed() {
		RoomParticipant coHost = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(150L).teamId(10L)
				.role(RoomParticipant.Role.CO_HOST).status(RoomParticipant.Status.JOINED).build();
		RoomParticipant member = RoomParticipant.builder()
				.id(3L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED).build();

		when(participantRepository.findByRoomIdAndUserId(1L, 150L)).thenReturn(Optional.of(coHost));
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.of(member));

		// Co-host cannot appoint others
		GlobalException coHostEx = assertThrows(
				GlobalException.class,
				() -> participantService.setCoHost(privateRoom, 150L, 200L, true)
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), coHostEx.getCode());

		// Member cannot appoint others
		GlobalException memberEx = assertThrows(
				GlobalException.class,
				() -> participantService.setCoHost(privateRoom, 200L, 150L, false)
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), memberEx.getCode());

		// Host appoints member as CO_HOST and then revokes back to MEMBER
		RoomParticipant promoted = participantService.setCoHost(privateRoom, 100L, 200L, true);
		assertEquals(RoomParticipant.Role.CO_HOST, promoted.getRole());

		RoomParticipant demoted = participantService.setCoHost(privateRoom, 100L, 200L, false);
		assertEquals(RoomParticipant.Role.MEMBER, demoted.getRole());
	}

	@Test
	void closeRoom_onlyHostAllowed_marksRoomCancelledOrFinishedAndRemovesAllParticipants() {
		RoomParticipant host = RoomParticipant.builder()
				.id(1L).roomId(1L).userId(100L).teamId(10L)
				.role(RoomParticipant.Role.HOST).status(RoomParticipant.Status.JOINED).build();
		RoomParticipant joinedMember = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED).isReady(true).build();
		RoomParticipant pendingMember = RoomParticipant.builder()
				.id(3L).roomId(1L).userId(201L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.PENDING).isReady(false).build();

		when(roomRepository.findByCode("PRIV1234")).thenReturn(Optional.of(privateRoom));
		when(teamService.findByRoomId(1L)).thenReturn(List.of(teamA));
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.of(joinedMember));
		when(participantRepository.findByRoomIdAndUserId(1L, 100L)).thenReturn(Optional.of(host));
		when(participantRepository.findByRoomIdAndStatusIn(1L, List.of(RoomParticipant.Status.JOINED, RoomParticipant.Status.PENDING)))
				.thenReturn(List.of(host, joinedMember, pendingMember));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of());
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.PENDING))
				.thenReturn(List.of());

		GlobalException nonHostEx = assertThrows(
				GlobalException.class,
				() -> roomService.closeRoom(200L, "PRIV1234")
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), nonHostEx.getCode());

		// Waiting room -> CANCELLED
		RoomResponseDto closedWaiting = roomService.closeRoom(100L, "PRIV1234");
		assertEquals(Room.Status.CANCELLED, closedWaiting.getStatus());
		assertNotNull(closedWaiting.getEndedAt());
		assertEquals(RoomParticipant.Status.LEFT, host.getStatus());
		assertEquals(RoomParticipant.Status.LEFT, joinedMember.getStatus());
		assertEquals(RoomParticipant.Status.LEFT, pendingMember.getStatus());
		assertEquals(false, joinedMember.getIsReady());
		verify(participantRepository).saveAll(anyList());

		// IN_PROGRESS room -> FINISHED
		privateRoom.setStatus(Room.Status.IN_PROGRESS);
		privateRoom.setEndedAt(null);
		RoomResponseDto closedInProgress = roomService.closeRoom(100L, "PRIV1234");
		assertEquals(Room.Status.FINISHED, closedInProgress.getStatus());
		assertNotNull(closedInProgress.getEndedAt());
		verify(wsHandler, org.mockito.Mockito.times(2)).broadcastToChannel(eq("PRIV1234"), contains("ROOM_CLOSED"));
		verify(wsHandler, org.mockito.Mockito.times(2)).broadcastToChannel(eq(RoomWebSocketHandler.LOBBY_CHANNEL), contains("ROOM_CLOSED"));
	}

	@Test
	void hostAndCoHost_rejoiningPrivateRoomAfterLeaving_joinDirectly() {
		RoomParticipant leftHost = RoomParticipant.builder()
				.id(1L).roomId(1L).userId(100L)
				.role(RoomParticipant.Role.HOST)
				.status(RoomParticipant.Status.LEFT)
				.leftAt(Instant.now())
				.build();
		RoomParticipant leftCoHost = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(150L)
				.role(RoomParticipant.Role.CO_HOST)
				.status(RoomParticipant.Status.LEFT)
				.leftAt(Instant.now())
				.build();

		when(participantRepository.findByRoomIdAndUserId(1L, 100L)).thenReturn(Optional.of(leftHost));
		when(participantRepository.findByRoomIdAndUserId(1L, 150L)).thenReturn(Optional.of(leftCoHost));
		when(participantRepository.countByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED)).thenReturn(0L);
		when(participantRepository.findByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED)).thenReturn(List.of());

		RoomParticipant rejoinedHost = participantService.joinRoom(privateRoom, 100L, null, List.of(teamA));
		assertEquals(RoomParticipant.Status.JOINED, rejoinedHost.getStatus());
		assertEquals(RoomParticipant.Role.HOST, rejoinedHost.getRole());

		RoomParticipant rejoinedCoHost = participantService.joinRoom(privateRoom, 150L, null, List.of(teamA));
		assertEquals(RoomParticipant.Status.JOINED, rejoinedCoHost.getStatus());
		assertEquals(RoomParticipant.Role.CO_HOST, rejoinedCoHost.getRole());
	}

	@Test
	void joinRoom_viaRoomService_returnsPendingStatusForPrivateRoom() {
		when(roomRepository.findByCode("PRIV1234")).thenReturn(Optional.of(privateRoom));
		when(teamService.findByRoomId(1L)).thenReturn(List.of(teamA));
		when(participantRepository.findByRoomIdAndUserId(1L, 200L))
				.thenReturn(Optional.empty())
				.thenReturn(Optional.of(RoomParticipant.builder()
						.id(5L).roomId(1L).userId(200L)
						.role(RoomParticipant.Role.MEMBER)
						.status(RoomParticipant.Status.PENDING)
						.build()));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of());

		RoomResponseDto dto = roomService.joinRoom(200L, JoinRoomRequestDto.builder().code("PRIV1234").build());
		assertEquals(RoomParticipant.Status.PENDING, dto.getCurrentUserStatus());
		assertEquals(RoomParticipant.Role.MEMBER, dto.getCurrentUserRole());
		assertEquals(List.of(), dto.getParticipants());
		assertEquals(List.of(), dto.getPendingParticipants());
		verify(wsHandler).broadcastToChannel(eq("PRIV1234"), contains("JOIN_REQUEST"));
	}

	@Test
	void kickParticipant_permissionsAndRecompactAndBlockRejoin() {
		RoomParticipant host = RoomParticipant.builder()
				.id(1L).roomId(1L).userId(100L).teamId(10L)
				.role(RoomParticipant.Role.HOST).status(RoomParticipant.Status.JOINED)
				.turnOrder(1).joinedAt(Instant.parse("2026-12-28T15:00:00Z")).build();
		RoomParticipant coHost = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(150L).teamId(10L)
				.role(RoomParticipant.Role.CO_HOST).status(RoomParticipant.Status.JOINED)
				.turnOrder(1).joinedAt(Instant.parse("2026-12-28T15:00:01Z")).build();
		RoomParticipant coHost2 = RoomParticipant.builder()
				.id(3L).roomId(1L).userId(160L).teamId(10L)
				.role(RoomParticipant.Role.CO_HOST).status(RoomParticipant.Status.JOINED)
				.turnOrder(2).joinedAt(Instant.parse("2026-12-28T15:00:02Z")).build();
		RoomParticipant member = RoomParticipant.builder()
				.id(4L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED)
				.turnOrder(3).joinedAt(Instant.parse("2026-12-28T15:00:03Z")).build();

		when(roomRepository.findByCode("PRIV1234")).thenReturn(Optional.of(privateRoom));
		when(teamService.findByRoomId(1L)).thenReturn(List.of(teamA));
		when(participantRepository.findByRoomIdAndUserId(1L, 100L)).thenReturn(Optional.of(host));
		when(participantRepository.findByRoomIdAndUserId(1L, 150L)).thenReturn(Optional.of(coHost));
		when(participantRepository.findByRoomIdAndUserId(1L, 160L)).thenReturn(Optional.of(coHost2));
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.of(member));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of(coHost2));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.PENDING))
				.thenReturn(List.of());
		when(participantRepository.findByTeamIdAndStatus(10L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of(coHost2, member));

		// MEMBER cannot kick
		GlobalException memberEx = assertThrows(
				GlobalException.class,
				() -> roomService.kickParticipant(200L, "PRIV1234", 150L)
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), memberEx.getCode());

		// CO_HOST cannot kick HOST
		GlobalException coHostKickHostEx = assertThrows(
				GlobalException.class,
				() -> roomService.kickParticipant(150L, "PRIV1234", 100L)
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), coHostKickHostEx.getCode());

		// CO_HOST cannot kick another CO_HOST
		GlobalException coHostKickCoHostEx = assertThrows(
				GlobalException.class,
				() -> roomService.kickParticipant(150L, "PRIV1234", 160L)
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), coHostKickCoHostEx.getCode());

		// HOST kicks CO_HOST -> status KICKED, role reset to MEMBER, turnOrder null, teammates recompacted
		roomService.kickParticipant(100L, "PRIV1234", 150L);
		assertEquals(RoomParticipant.Status.KICKED, coHost.getStatus());
		assertEquals(RoomParticipant.Role.MEMBER, coHost.getRole());
		assertEquals(null, coHost.getTurnOrder());
		assertEquals(1, coHost2.getTurnOrder());
		assertEquals(2, member.getTurnOrder());
		verify(wsHandler).broadcastToChannel(eq("PRIV1234"), contains("MEMBER_KICKED"));

		// CO_HOST2 can kick MEMBER
		roomService.kickParticipant(160L, "PRIV1234", 200L);
		assertEquals(RoomParticipant.Status.KICKED, member.getStatus());

		// Kicked user cannot rejoin
		GlobalException rejoinEx = assertThrows(
				GlobalException.class,
				() -> participantService.joinRoom(privateRoom, 200L, null, List.of(teamA))
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), rejoinEx.getCode());
	}

	@Test
	void getRoomById_blocksOutsidersOnPrivateRoom_allowsPublicAndMembersAndHost() {
		RoomParticipant member = RoomParticipant.builder()
				.id(2L).roomId(1L).userId(200L).teamId(10L)
				.role(RoomParticipant.Role.MEMBER).status(RoomParticipant.Status.JOINED).build();

		when(roomRepository.findById(1L)).thenReturn(Optional.of(privateRoom));
		when(roomRepository.findById(2L)).thenReturn(Optional.of(publicRoom));
		when(teamService.findByRoomId(1L)).thenReturn(List.of(teamA));
		when(teamService.findByRoomId(2L)).thenReturn(List.of());
		when(participantRepository.findByRoomIdAndUserId(1L, 999L)).thenReturn(Optional.empty());
		when(participantRepository.findByRoomIdAndUserId(1L, 200L)).thenReturn(Optional.of(member));
		when(participantRepository.findByRoomIdAndUserId(1L, 100L)).thenReturn(Optional.empty());
		when(participantRepository.findByRoomIdAndUserId(2L, 999L)).thenReturn(Optional.empty());
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of(member));
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(1L, RoomParticipant.Status.PENDING))
				.thenReturn(List.of());
		when(participantRepository.findByRoomIdAndStatusOrderByJoinedAtAsc(2L, RoomParticipant.Status.JOINED))
				.thenReturn(List.of());

		// Outsider blocked on private room
		GlobalException forbiddenEx = assertThrows(
				GlobalException.class,
				() -> roomService.getRoomById(999L, 1L)
		);
		assertEquals(HttpStatus.FORBIDDEN.value(), forbiddenEx.getCode());

		// Member and host allowed on private room
		assertEquals(1L, roomService.getRoomById(200L, 1L).getId());
		assertEquals(1L, roomService.getRoomById(100L, 1L).getId());

		// Outsider allowed on public room
		assertEquals(2L, roomService.getRoomById(999L, 2L).getId());
	}

}

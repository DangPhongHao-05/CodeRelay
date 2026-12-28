package com.coderelay.backend.domain.room.controller;

import com.coderelay.backend.domain.auth.internal.dto.ResponseDTO;
import com.coderelay.backend.domain.auth.internal.service.AuthService;
import com.coderelay.backend.domain.room.dto.request.CreateRoomRequestDto;
import com.coderelay.backend.domain.room.dto.request.JoinRoomRequestDto;
import com.coderelay.backend.domain.room.dto.request.RenameTeamRequestDto;
import com.coderelay.backend.domain.room.dto.request.TurnSwapRequestCreateDto;
import com.coderelay.backend.domain.room.dto.request.UpdateCoHostRequestDto;
import com.coderelay.backend.domain.room.dto.response.RoomResponseDto;
import com.coderelay.backend.domain.room.service.RoomService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@RequestMapping("/api/rooms")
@RestController
public class RoomController {

	AuthService authService;
	RoomService roomService;

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping
	public ResponseDTO<RoomResponseDto> createRoom(
			@RequestBody CreateRoomRequestDto request
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.createRoom(userId, request);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Tạo phòng thành công")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@GetMapping
	public ResponseDTO<List<RoomResponseDto>> listRooms() {
		Long userId = authService.getAuthenticatedUserId();
		List<RoomResponseDto> response = roomService.listRooms(userId);

		return ResponseDTO.<List<RoomResponseDto>>builder()
				.success(true)
				.message("Lấy danh sách phòng thành công")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@GetMapping("/id/{id}")
	public ResponseDTO<RoomResponseDto> getRoomById(
			@PathVariable Long id
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.getRoomById(userId, id);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Lấy thông tin phòng thành công")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@GetMapping("/{code}")
	public ResponseDTO<RoomResponseDto> getRoomByCode(
			@PathVariable String code
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.getRoomByCode(userId, code);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Lấy thông tin phòng thành công")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/join")
	public ResponseDTO<RoomResponseDto> joinRoom(
			@RequestBody JoinRoomRequestDto request
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.joinRoom(userId, request);

		String message = response.getCurrentUserStatus() != null
				&& response.getCurrentUserStatus().name().equals("PENDING")
				? "Đã gửi yêu cầu tham gia, vui lòng chờ chủ phòng duyệt"
				: "Tham gia phòng thành công";

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message(message)
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/join-requests/{targetUserId}/approve")
	public ResponseDTO<RoomResponseDto> approveJoinRequest(
			@PathVariable String code,
			@PathVariable Long targetUserId
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.approveJoinRequest(userId, code, targetUserId);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đã chấp nhận yêu cầu tham gia")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/join-requests/{targetUserId}/reject")
	public ResponseDTO<RoomResponseDto> rejectJoinRequest(
			@PathVariable String code,
			@PathVariable Long targetUserId
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.rejectJoinRequest(userId, code, targetUserId);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đã từ chối yêu cầu tham gia")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/participants/{targetUserId}/co-host")
	public ResponseDTO<RoomResponseDto> updateCoHost(
			@PathVariable String code,
			@PathVariable Long targetUserId,
			@RequestBody UpdateCoHostRequestDto request
	) {
		Long userId = authService.getAuthenticatedUserId();
		boolean coHost = request != null && Boolean.TRUE.equals(request.getCoHost());
		RoomResponseDto response = roomService.updateCoHost(userId, code, targetUserId, coHost);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message(coHost ? "Đã bổ nhiệm người đồng tổ chức" : "Đã gỡ quyền đồng tổ chức")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/participants/{targetUserId}/kick")
	public ResponseDTO<RoomResponseDto> kickParticipant(
			@PathVariable String code,
			@PathVariable Long targetUserId
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.kickParticipant(userId, code, targetUserId);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đã loại thành viên khỏi phòng")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/teams/{teamId}/rename")
	public ResponseDTO<RoomResponseDto> renameTeam(
			@PathVariable String code,
			@PathVariable Long teamId,
			@RequestBody RenameTeamRequestDto request
	) {
		Long userId = authService.getAuthenticatedUserId();
		String name = request != null ? request.getName() : null;
		RoomResponseDto response = roomService.renameTeam(userId, code, teamId, name);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đổi tên đội thành công")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/turn-swap/request")
	public ResponseDTO<RoomResponseDto> requestTurnSwap(
			@PathVariable String code,
			@RequestBody TurnSwapRequestCreateDto request
	) {
		Long userId = authService.getAuthenticatedUserId();
		Long targetUserId = request != null ? request.getTargetUserId() : null;
		RoomResponseDto response = roomService.requestTurnSwap(userId, code, targetUserId);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đã gửi yêu cầu đổi vị trí")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/turn-swap/{requestId}/accept")
	public ResponseDTO<RoomResponseDto> acceptTurnSwap(
			@PathVariable String code,
			@PathVariable String requestId
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.acceptTurnSwap(userId, code, requestId);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đã đổi vị trí thành công")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/turn-swap/{requestId}/reject")
	public ResponseDTO<RoomResponseDto> rejectTurnSwap(
			@PathVariable String code,
			@PathVariable String requestId
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.rejectTurnSwap(userId, code, requestId);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đã từ chối yêu cầu đổi vị trí")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/turn-swap/{requestId}/cancel")
	public ResponseDTO<RoomResponseDto> cancelTurnSwap(
			@PathVariable String code,
			@PathVariable String requestId
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.cancelTurnSwap(userId, code, requestId);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đã hủy yêu cầu đổi vị trí")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/close")
	public ResponseDTO<RoomResponseDto> closeRoom(
			@PathVariable String code
	) {
		Long userId = authService.getAuthenticatedUserId();
		RoomResponseDto response = roomService.closeRoom(userId, code);

		return ResponseDTO.<RoomResponseDto>builder()
				.success(true)
				.message("Đã tắt phòng thành công")
				.data(response)
				.build();
	}

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/{code}/leave")
	public ResponseDTO<Void> leaveRoom(
			@PathVariable String code
	) {
		Long userId = authService.getAuthenticatedUserId();
		roomService.leaveRoom(userId, code);

		return ResponseDTO.<Void>builder()
				.success(true)
				.message("Rời phòng thành công")
				.build();
	}

}

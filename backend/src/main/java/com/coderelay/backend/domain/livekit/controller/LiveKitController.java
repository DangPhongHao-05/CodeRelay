package com.coderelay.backend.domain.livekit.controller;

import com.coderelay.backend.domain.auth.internal.dto.ResponseDTO;
import com.coderelay.backend.domain.auth.internal.service.AuthService;
import com.coderelay.backend.domain.livekit.dto.request.LiveKitTokenRequestDto;
import com.coderelay.backend.domain.livekit.dto.response.LiveKitTokenResponseDto;
import com.coderelay.backend.domain.livekit.service.LiveKitService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@RequestMapping("/api/livekit")
@RestController
public class LiveKitController {

	AuthService authService;
	LiveKitService liveKitService;

	@PreAuthorize("@TokenSecurity.isValid()")
	@PostMapping("/token")
	public ResponseDTO<LiveKitTokenResponseDto> createToken(
			@RequestBody LiveKitTokenRequestDto request
	) {
		Long userId = authService.getAuthenticatedUserId();
		LiveKitTokenResponseDto response = liveKitService.createToken(userId, request);

		return ResponseDTO.<LiveKitTokenResponseDto>builder()
				.success(true)
				.message("Tạo token LiveKit thành công")
				.data(response)
				.build();
	}

}

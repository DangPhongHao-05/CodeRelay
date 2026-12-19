package com.coderelay.backend.common.security;

import com.coderelay.backend.common.constant.WarningConstant;
import com.coderelay.backend.common.exception.entity.GlobalException;
import com.coderelay.backend.domain.auth.internal.service.AuthService;
import com.coderelay.backend.domain.auth.internal.service.InvalidatedAccessTokenService;
import com.coderelay.backend.domain.auth.internal.service.JwtService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

@SuppressWarnings(value = {WarningConstant.UNUSED})
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@Component("TokenSecurity")
public class TokenSecurity {

	AuthService authService;
	JwtService jwtService;
	InvalidatedAccessTokenService invalidatedAccessTokenService;

	public boolean isValid() {
		authService.getAuthentication();
		return true;
	}

}
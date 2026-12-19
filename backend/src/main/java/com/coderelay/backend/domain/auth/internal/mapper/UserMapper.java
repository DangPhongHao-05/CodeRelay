package com.coderelay.backend.domain.auth.internal.mapper;

import com.coderelay.backend.config.MapStructConfig;
import com.coderelay.backend.domain.auth.internal.dto.request.SignUpRequestDto;
import com.coderelay.backend.domain.auth.internal.dto.response.UserResponseDto;
import com.coderelay.backend.domain.auth.internal.entity.User;
import org.mapstruct.Mapper;

@Mapper(config = MapStructConfig.class)
public interface UserMapper {
	User toUser(SignUpRequestDto request);
	UserResponseDto toUserResponseDto(User user);
}
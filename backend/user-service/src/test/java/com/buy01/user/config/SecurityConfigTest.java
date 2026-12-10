package com.buy01.user.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class SecurityConfigTest {

    @Test
    void createsPasswordEncoderAndVerifiesPasswords() {
        SecurityConfig config = new SecurityConfig(new HeadersFilter());

        var encoder = config.passwordEncoder();
        String encoded = encoder.encode("password");

        assertThat(encoder.matches("password", encoded)).isTrue();
        assertThat(encoder.matches("wrong", encoded)).isFalse();
    }

    @Test
    void delegatesAuthenticationManagerCreation() throws Exception {
        SecurityConfig config = new SecurityConfig(new HeadersFilter());
        AuthenticationConfiguration configuration = mock(AuthenticationConfiguration.class);

        config.authenticationManager(configuration);

        verify(configuration).getAuthenticationManager();
    }
}

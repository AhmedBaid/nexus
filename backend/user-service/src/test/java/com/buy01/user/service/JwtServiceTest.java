package com.buy01.user.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.Date;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.buy01.user.model.Role;
import com.buy01.user.model.User;
import com.buy01.user.services.JwtService;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.SignatureException;

class JwtServiceTest {

    private static final String SECRET = "c3VwZXItc2VjdXJlLXRlc3Qta2V5LWZvci1qd3QtMTIzNDU2Nzg5MA==";

    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "secret", SECRET);
    }

    @Test
    void generatesAndReadsRoleAndIdClaims() {
        User user = new User();
        user.setId("user-1");
        user.setRole(Role.SELLER);

        String token = jwtService.generateToken(user);

        assertThat(jwtService.extractId(token)).isEqualTo("user-1");
        assertThat(jwtService.extractRole(token)).isEqualTo("SELLER");
        assertThat(jwtService.isTokenExpired(token)).isFalse();
    }

    @Test
    void generatesTokenWithNullRoleAsEmptyClaim() {
        String token = jwtService.generateToken("user-1", null);

        assertThat(jwtService.extractId(token)).isEqualTo("user-1");
        assertThat(jwtService.extractRole(token)).isEmpty();
    }

    @Test
    void generatesTokenByIdOnly() {
        String token = jwtService.generateToken("user-2");

        assertThat(jwtService.extractId(token)).isEqualTo("user-2");
    }

    @Test
    void rejectsMalformedAndWrongSignatureTokens() {
        assertThatThrownBy(() -> jwtService.extractId("not-a-jwt"))
                .isInstanceOf(MalformedJwtException.class);

        SecretKey differentKey = Keys.hmacShaKeyFor(
                Decoders.BASE64.decode("YW5vdGhlci1zZWN1cmUtdGVzdC1rZXktZm9yLWp3dC1zaWduaW5n"));
        String token = Jwts.builder()
                .subject("user-1")
                .claim("role", "SELLER")
                .expiration(Date.from(Instant.now().plusSeconds(300)))
                .signWith(differentKey)
                .compact();

        assertThatThrownBy(() -> jwtService.extractRole(token))
                .isInstanceOf(SignatureException.class);
    }

    @Test
    void rejectsExpiredTokens() {
        SecretKey signingKey = Keys.hmacShaKeyFor(Decoders.BASE64.decode(SECRET));
        String token = Jwts.builder()
                .subject("user-1")
                .claim("role", "SELLER")
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(signingKey)
                .compact();

        assertThatThrownBy(() -> jwtService.isTokenExpired(token))
                .isInstanceOf(ExpiredJwtException.class);
    }
}

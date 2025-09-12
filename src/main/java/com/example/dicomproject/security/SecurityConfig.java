package com.example.dicomproject.security;


import com.example.dicomproject.auth.JwtAuthFilter;
import com.example.dicomproject.auth.JwtService;
import com.example.dicomproject.auth.TokenStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import java.util.Arrays;
import java.util.List;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private static final String[] SWAGGER_WHITELIST = {
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-ui.html"
    };

    /** JwtAuthFilter는 @Bean으로 생성 */
    @Bean
    public JwtAuthFilter jwtAuthFilter(
            JwtService jwtService,
            UserDetailsService userDetailsService,
            TokenStore tokenStore
    ) {
        return new JwtAuthFilter(jwtService, userDetailsService, tokenStore);
    }


    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration cfg = new CorsConfiguration();

        // 프론트 오리진만 명시 (여러 개면 콤마 추가)
        cfg.setAllowedOriginPatterns(List.of("http://localhost:3000", "http://210.94.241.38:3000","http://210.94.241.40:3000","http://210.94.241.5:3000"));

        cfg.setAllowedMethods(List.of("GET","POST","PUT","DELETE","PATCH","OPTIONS"));
        cfg.setAllowedHeaders(List.of("*"));
        cfg.setExposedHeaders(List.of("X-Access-Exp","X-Refresh-Exp"));
        // 브라우저에서 읽게 할 응답 헤더(필요시)
        cfg.setExposedHeaders(List.of("Authorization","Location","Content-Disposition"));

        // Authorization 헤더만 쓸 거면 false 권장
        cfg.setAllowCredentials(true);

        cfg.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cfg);
        return source;
    }

    /** 보안 체인 */
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            CorsConfigurationSource corsConfigurationSource,
            JwtAuthFilter jwtAuthFilter
    ) throws Exception {
        http
          .csrf(csrf -> csrf.disable())
                .cors(c -> c.configurationSource(corsConfigurationSource))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // ✅ 공개 엔드포인트만 permitAll
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/signup", "/api/auth/refresh").permitAll()

                        // ⛔ 아래 엔드포인트는 인증 필요 (permitAll 제거)
                        .requestMatchers("/api/auth/profile", "/api/auth/password", "/api/auth/me", "/api/auth/deactivate").authenticated()

                        .requestMatchers(HttpMethod.GET, "/api/dicom/instances/**","/api/dicom/studies/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/dicom/query/**").permitAll()
                        .requestMatchers("/api/admin/**").permitAll()
                        .requestMatchers("/internal/audit").permitAll()
                        .requestMatchers("/api/reports/**").permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(SWAGGER_WHITELIST).permitAll()
                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(ex -> ex.authenticationEntryPoint((req, res, e) -> {
                    res.setStatus(401);
                    res.setHeader("WWW-Authenticate", "Bearer error=\"unauthorized\"");
                    res.setContentType("application/json;charset=UTF-8");
                    res.getWriter().write("{\"error\":\"unauthorized\"}");
                }));

        return http.build();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration cfg) throws Exception {
        return cfg.getAuthenticationManager();
    }
}
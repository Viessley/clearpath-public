package com.clearpath.backend.controller.phase1;

import com.clearpath.backend.dto.phase1.AuthResponse;
import com.clearpath.backend.dto.phase1.LoginRequest;
import com.clearpath.backend.dto.phase1.RegisterRequest;
import com.clearpath.backend.entity.User;
import com.clearpath.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.util.Date;


@RestController
@RequestMapping("/api/auth")

public class AuthController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    // JWT signing key — read from the JWT_SECRET env var. The fallback only
    // exists so local dev runs without config; production MUST set JWT_SECRET.
    @Value("${jwt.secret:clearpath-local-dev-only-secret-min-32-characters-long}")
    private String SECRET_KEY;

    @PostMapping("/register")
    public AuthResponse register(@RequestBody RegisterRequest request) {
        String email = request.getEmail();

        //Check the email already exists
        if (userRepository.findByEmail(email) != null) {
            return AuthResponse.error("Email already exists");
        }

        //Create a new User
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setNickname(request.getNickname());
        user.setCreatedAt(java.time.LocalDateTime.now());

        userRepository.save(user);

        return AuthResponse.registered("Registration successful", email);
    }

    @PostMapping("/login")
    public AuthResponse login(@RequestBody LoginRequest request){
        User user = userRepository.findByEmail(request.getEmail());

        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            return AuthResponse.error("Invalid email or password");
        }

        user.setLastLogin(java.time.LocalDateTime.now());
        userRepository.save(user);

        String token = Jwts.builder()
                .setSubject(user.getEmail())
                .claim("userId", user.getId())
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 86400000)) // 24小时
                .signWith(Keys.hmacShaKeyFor(SECRET_KEY.getBytes()))
                .compact();

        return AuthResponse.loggedIn("Login successful", token, user.getEmail(), user.getNickname(), user.getId());
    }
}

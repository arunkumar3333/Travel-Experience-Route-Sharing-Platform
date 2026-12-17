package com.example.Travel_Experience_Route_Sharing_Platform.config;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Role;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Users;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements CommandLineRunner {

    @Autowired
    private UserRepository userRepository;

    @Override
    public void run(String... args) {
        String adminEmail = "admin@travelplatform.com";
        if (userRepository.findByEmail(adminEmail).isEmpty()) {
            Users admin = new Users();
            admin.setFullName("Platform Admin");
            admin.setEmail(adminEmail);
            admin.setPasswordHash("admin123");
            admin.setRole(Role.ROLE_ADMIN);
            admin.setBio("System Administrator");
            userRepository.save(admin);
        }
    }
}
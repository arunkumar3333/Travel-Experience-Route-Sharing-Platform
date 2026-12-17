package com.example.Travel_Experience_Route_Sharing_Platform.Controller;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Users;
import com.example.Travel_Experience_Route_Sharing_Platform.Service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
@RestController
@RequestMapping("/api/user")
public class UserController {

    @Autowired
    UserService userService;

    @PostMapping("/insert")
    public Users createUser(@RequestBody Users users){
        return userService.createUser(users);
    }

    @PostMapping("/login")
    public org.springframework.http.ResponseEntity<?> login(@RequestBody Users loginRequest) {
        Users authenticatedUser = userService.login(
                loginRequest.getEmail(),
                loginRequest.getPasswordHash()
        );
        if (authenticatedUser == null) {
            return org.springframework.http.ResponseEntity
                    .status(org.springframework.http.HttpStatus.UNAUTHORIZED)
                    .body(java.util.Map.of("message", "Invalid email or password"));
        }
        return org.springframework.http.ResponseEntity.ok(authenticatedUser);
    }
    @PostMapping("/insertmany")
    public List<Users> createUserMany(@RequestBody List<Users> users){
        return userService.createUserMany(users);
    }

    @GetMapping("fetch")
    public List<Users> fetch(){
        return userService.fetch();
    }

    @GetMapping("/fetch/{id}")
    public Users fetchId(@PathVariable Long id){
        return userService.fetchById(id);
    }
    @DeleteMapping("/delete/{id}")
    public ResponseEntity<String> delete(
            @PathVariable Long id,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        if (!"ROLE_ADMIN".equals(role)) {
            return ResponseEntity.status(403).body("Access denied: Admin only");
        }
        return ResponseEntity.ok(userService.delete(id));
    }

    @PutMapping("/update/{id}")
    public Users update(@PathVariable Long id,@RequestBody Users users){
        return userService.update(id,users);
    }
}

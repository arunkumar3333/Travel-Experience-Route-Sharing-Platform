package com.example.Travel_Experience_Route_Sharing_Platform.Entity;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "trip_likes",
        uniqueConstraints = {
                @UniqueConstraint(
                        columnNames = {"trip_id", "user_id"}
                )
        }
)
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class TripLikes {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(
            name = "trip_id",
            nullable = false,
            foreignKey = @ForeignKey(
                    name = "fk_trip_likes_trip"
            )
    )
    private Trip trip;

    @ManyToOne
    @JoinColumn(
            name = "user_id",
            nullable = false,
            foreignKey = @ForeignKey(
                    name = "fk_trip_likes_user"
            )
    )
    private Users user;
}

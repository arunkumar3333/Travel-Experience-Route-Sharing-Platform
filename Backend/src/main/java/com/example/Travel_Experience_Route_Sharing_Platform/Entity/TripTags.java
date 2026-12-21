package com.example.Travel_Experience_Route_Sharing_Platform.Entity;

import com.fasterxml.jackson.annotation.JsonIncludeProperties;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@ToString(exclude = {"trip"})
@Table(
        name = "trip_tags",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_trip_tag_name",
                        columnNames = {"trip_id", "tag_name"}
                )
        }
)
public class TripTags {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "trip_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    @JsonIncludeProperties({
            "id",
            "title",
            "startLocation",
            "endLocation",
            "coverImageUrl",
            "currency",
            "totalCost",
            "totalDistanceKm"
    })
    private Trip trip;

    @Column(name = "tag_name", nullable = false, length = 50)
    private String tagName;
}
package com.example.Travel_Experience_Route_Sharing_Platform.Entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Data
@AllArgsConstructor
@NoArgsConstructor
@Table(name = "trip_tags")
public class TripTags
{
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trip_id",nullable = false)
    @JsonIgnore
    private Trip trip;

    @Column(name = "tag_name",nullable = false,length = 50)
    private String tagName;

}

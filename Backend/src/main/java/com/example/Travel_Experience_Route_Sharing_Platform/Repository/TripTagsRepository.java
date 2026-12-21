package com.example.Travel_Experience_Route_Sharing_Platform.Repository;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripTags;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface TripTagsRepository extends JpaRepository<TripTags, Long> {

    boolean existsByTripIdAndTagNameIgnoreCase(Long tripId, String tagName);

    List<TripTags> findByTripId(Long tripId);

    List<TripTags> findByTagNameIgnoreCase(String tagName);

    List<TripTags> findByTagNameContainingIgnoreCase(String tagName);

    @Query("SELECT DISTINCT t.tagName FROM TripTags t ORDER BY t.tagName ASC")
    List<String> findAllDistinctTagNames();
}
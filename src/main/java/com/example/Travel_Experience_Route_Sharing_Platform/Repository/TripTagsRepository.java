package com.example.Travel_Experience_Route_Sharing_Platform.Repository;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripTags;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TripTagsRepository extends JpaRepository<TripTags,Long>
{
    boolean existsByTripIdAndTagNameIgnoreCase(Long tripId, String tagName);

    List<TripTags> findByTripId(Long tripId);

    List<TripTags> findByTagNameIgnoreCase(String tagName);
}

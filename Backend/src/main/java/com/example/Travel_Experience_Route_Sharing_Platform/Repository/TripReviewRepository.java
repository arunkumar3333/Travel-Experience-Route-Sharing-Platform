package com.example.Travel_Experience_Route_Sharing_Platform.Repository;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TripReviewRepository extends JpaRepository<TripReview, Long>
{
    boolean existsByTripIdAndUsersId(Long tripId, Long userId);
    // 1. Fetch all reviews for a specific trip (newest first)
    List<TripReview> findByTripIdOrderByCreatedAtDesc(Long tripId);

    // 2. Fetch all reviews written by a specific user (newest first)
    List<TripReview> findByUsersIdOrderByCreatedAtDesc(Long userId);

    // 3. Fetch a specific user's review on a specific trip
    Optional<TripReview> findByTripIdAndUsersId(Long tripId,Long userId);
}

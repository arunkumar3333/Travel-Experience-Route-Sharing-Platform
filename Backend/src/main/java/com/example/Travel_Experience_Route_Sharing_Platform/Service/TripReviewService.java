package com.example.Travel_Experience_Route_Sharing_Platform.Service;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Trip;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripReview;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Users;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripRepository;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripReviewRepository;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@Service
public class TripReviewService
{
    @Autowired
    TripReviewRepository tripReviewRepository;

    @Autowired
    TripRepository tripRepository;

    @Autowired
    UserRepository userRepository;


    public TripReview addReview(Long tripId, Long userId, TripReview tripReview)
    {
        if(tripReview.getRating()==null|| tripReview.getRating()<1|| tripReview.getRating()>5)
        {
            throw new IllegalArgumentException("Rating must be between 1 and 5");
        }
        if(tripReviewRepository.existsByTripIdAndUsersId(tripId,userId)){
            throw new RuntimeException("You have already reviewed this trip.");
        }
        Trip trip=tripRepository.findById(tripId).orElseThrow(()->
                new RuntimeException("Trip not found with id: " + tripId));
        Users users=userRepository.findById(userId).orElseThrow(()->
                new RuntimeException("User not found with id: " + userId));
        tripReview.setTrip(trip);
        tripReview.setUsers(users);

        return tripReviewRepository.save(tripReview);
    }

    public List<TripReview> fetch() {
        return tripReviewRepository.findAll();
    }

    // 1. Fetch single review by reviewId
    public TripReview getReviewById(Long reviewId) {
        return tripReviewRepository.findById(reviewId).orElseThrow(()->
                new RuntimeException("Review not found with id: " + reviewId));
    }

    // 2. Fetch all reviews for a tripId
    public List<TripReview> getReviewsByTripId(Long tripId) {
        return tripReviewRepository.findByTripIdOrderByCreatedAtDesc(tripId);
    }

    // 3. Fetch all reviews by a userId
    public List<TripReview> getReviewsByUserId(Long userId) {
        return tripReviewRepository.findByUsersIdOrderByCreatedAtDesc(userId);
    }

    // 4. Fetch one specific review by both tripId AND userId
    public TripReview getReviewByTripIdAndUserId(Long tripId, Long userId)
    {
        return tripReviewRepository.findByTripIdAndUsersId(tripId,userId).orElseThrow(()->
                new RuntimeException("No review found for tripId " + tripId + " and userId " + userId));
    }

    public TripReview updateReview(Long reviewId, Long userId, TripReview updatedDetails) {
        if (updatedDetails.getRating() == null || updatedDetails.getRating() < 1 || updatedDetails.getRating() > 5) {
            throw new IllegalArgumentException("Rating must be between 1 and 5");
        }

        TripReview existingReview = tripReviewRepository.findById(reviewId)
                .orElseThrow(() -> new RuntimeException("Review not found with id: " + reviewId));

        // Security check: ensure only the author can edit their own review
        if (!existingReview.getUsers().getId().equals(userId)) {
            throw new RuntimeException("You are not authorized to update this review.");
        }

        existingReview.setRating(updatedDetails.getRating());
        existingReview.setReviewText(updatedDetails.getReviewText());

        return tripReviewRepository.save(existingReview);
    }


    public String deleteReview(Long reviewId, Long userId)
    {
        TripReview existingReview=tripReviewRepository.findById(reviewId).orElseThrow(
                ()->new RuntimeException("Review not found with id: " + reviewId)
        );
        if(!existingReview.getUsers().getId().equals(userId)){
            throw new RuntimeException("You are not authorized to delete this review.");
        }
        tripReviewRepository.delete(existingReview);
        return "Review deleted successfully.";
    }
}

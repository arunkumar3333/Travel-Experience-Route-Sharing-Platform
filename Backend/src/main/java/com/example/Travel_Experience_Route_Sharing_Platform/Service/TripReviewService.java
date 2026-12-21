package com.example.Travel_Experience_Route_Sharing_Platform.Service;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Trip;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripReview;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Users;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripRepository;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripReviewRepository;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.UserRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@Service
public class TripReviewService {

    private final TripReviewRepository tripReviewRepository;
    private final TripRepository tripRepository;
    private final UserRepository userRepository;

    public TripReviewService(
            TripReviewRepository tripReviewRepository,
            TripRepository tripRepository,
            UserRepository userRepository) {
        this.tripReviewRepository = tripReviewRepository;
        this.tripRepository = tripRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public TripReview addReview(Long tripId, Long userId, TripReview tripReview) {
        validateRating(tripReview);

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Trip not found with id: " + tripId
                ));

        Users user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found with id: " + userId
                ));

        String role = user.getRole() != null ? user.getRole().toString() : "";
        if (!"ROLE_USER".equalsIgnoreCase(role) && !"USER".equalsIgnoreCase(role)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only users with ROLE_USER can submit trip reviews."
            );
        }

        if (tripReviewRepository.existsByTripIdAndUsersId(tripId, userId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already reviewed this trip."
            );
        }

        TripReview review = new TripReview();
        review.setTrip(trip);
        review.setUsers(user);
        review.setRating(tripReview.getRating());
        review.setReviewText(normalizeText(tripReview.getReviewText()));

        return tripReviewRepository.save(review);
    }

    public List<TripReview> fetch() {
        return tripReviewRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    // 1. Fetch single review by reviewId (returns null so controller sends 404)
    public TripReview getReviewById(Long reviewId) {
        return tripReviewRepository.findById(reviewId).orElse(null);
    }

    // 2. Fetch all reviews for a tripId
    public List<TripReview> getReviewsByTripId(Long tripId) {
        return tripReviewRepository.findByTripIdOrderByCreatedAtDesc(tripId);
    }

    // 3. Fetch all reviews by a userId
    public List<TripReview> getReviewsByUserId(Long userId) {
        return tripReviewRepository.findByUsersIdOrderByCreatedAtDesc(userId);
    }

    // 4. Fetch one specific review by tripId AND userId (returns null so controller sends 204)
    public TripReview getReviewByTripIdAndUserId(Long tripId, Long userId) {
        return tripReviewRepository.findByTripIdAndUsersId(tripId, userId).orElse(null);
    }

    @Transactional
    public TripReview updateReview(Long reviewId, Long userId, TripReview updatedDetails) {
        validateRating(updatedDetails);

        TripReview existingReview = tripReviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Review not found with id: " + reviewId
                ));

        // Security check: ensure only the author can edit their own review
        if (existingReview.getUsers() == null
                || !Objects.equals(existingReview.getUsers().getId(), userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not authorized to update this review."
            );
        }

        existingReview.setRating(updatedDetails.getRating());
        existingReview.setReviewText(normalizeText(updatedDetails.getReviewText()));

        return tripReviewRepository.save(existingReview);
    }

    @Transactional
    public String deleteReview(Long reviewId, Long userId) {
        TripReview existingReview = tripReviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Review not found with id: " + reviewId
                ));

        if (existingReview.getUsers() == null
                || !Objects.equals(existingReview.getUsers().getId(), userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not authorized to delete this review."
            );
        }

        tripReviewRepository.delete(existingReview);
        return "Review deleted successfully.";
    }

    private void validateRating(TripReview review) {
        if (review == null
                || review.getRating() == null
                || review.getRating() < 1
                || review.getRating() > 5) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rating must be between 1 and 5."
            );
        }
    }

    private String normalizeText(String text) {
        if (text == null) return null;
        String trimmed = text.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
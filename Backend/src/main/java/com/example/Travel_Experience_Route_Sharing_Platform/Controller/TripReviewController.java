package com.example.Travel_Experience_Route_Sharing_Platform.Controller;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripReview;
import com.example.Travel_Experience_Route_Sharing_Platform.Service.TripReviewService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trip_review")
public class TripReviewController {

    private final TripReviewService tripReviewService;

    public TripReviewController(TripReviewService tripReviewService) {
        this.tripReviewService = tripReviewService;
    }

    // POST /api/trip_review/insert?tripId=1&userId=1
    @PostMapping("/insert")
    public ResponseEntity<?> addReview(
            @RequestParam Long tripId,
            @RequestParam Long userId,
            @RequestBody TripReview tripReview) {
        if (!isValidRating(tripReview)) {
            return ResponseEntity.badRequest().body("Rating must be between 1 and 5.");
        }
        TripReview saved = tripReviewService.addReview(tripId, userId, tripReview);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // GET /api/trip_review/fetch
    @GetMapping("/fetch")
    public List<TripReview> fetch() {
        return tripReviewService.fetch();
    }

    // GET /api/trip_review/fetch/{reviewId}
    @GetMapping("/fetch/{reviewId}")
    public ResponseEntity<TripReview> getReviewById(@PathVariable Long reviewId) {
        TripReview review = tripReviewService.getReviewById(reviewId);
        if (review == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(review);
    }

    // GET /api/trip_review/fetch/trip/{tripId}
    @GetMapping("/fetch/trip/{tripId}")
    public List<TripReview> getReviewsByTripId(@PathVariable Long tripId) {
        return tripReviewService.getReviewsByTripId(tripId);
    }

    // GET /api/trip_review/fetch/user/{userId}
    @GetMapping("/fetch/user/{userId}")
    public List<TripReview> getReviewsByUserId(@PathVariable Long userId) {
        return tripReviewService.getReviewsByUserId(userId);
    }

    // GET /api/trip_review/fetch/search?tripId=1&userId=1
    @GetMapping("/fetch/search")
    public ResponseEntity<TripReview> getReviewByTripAndUser(
            @RequestParam Long tripId,
            @RequestParam Long userId) {
        TripReview review = tripReviewService.getReviewByTripIdAndUserId(tripId, userId);
        if (review == null) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok(review);
    }

    // PUT /api/trip_review/update/{reviewId}?userId=1
    @PutMapping("/update/{reviewId}")
    public ResponseEntity<?> updateReview(
            @PathVariable Long reviewId,
            @RequestParam Long userId,
            @RequestBody TripReview updatedDetails) {
        if (!isValidRating(updatedDetails)) {
            return ResponseEntity.badRequest().body("Rating must be between 1 and 5.");
        }
        TripReview updated = tripReviewService.updateReview(reviewId, userId, updatedDetails);
        return ResponseEntity.ok(updated);
    }

    // DELETE /api/trip_review/delete/{reviewId}?userId=1
    @DeleteMapping("/delete/{reviewId}")
    public ResponseEntity<String> deleteReview(
            @PathVariable Long reviewId,
            @RequestParam Long userId) {
        return ResponseEntity.ok(tripReviewService.deleteReview(reviewId, userId));
    }

    private boolean isValidRating(TripReview review) {
        return review != null
                && review.getRating() != null
                && review.getRating() >= 1
                && review.getRating() <= 5;
    }
}
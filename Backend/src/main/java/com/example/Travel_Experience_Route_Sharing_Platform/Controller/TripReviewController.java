package com.example.Travel_Experience_Route_Sharing_Platform.Controller;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripReview;
import com.example.Travel_Experience_Route_Sharing_Platform.Service.TripReviewService;
import com.example.Travel_Experience_Route_Sharing_Platform.Service.TripService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trip_review")
public class TripReviewController {
    @Autowired
    TripReviewService tripReviewService;

    @PostMapping("/insert")
    public TripReview addReview(@RequestParam Long tripId,
                                @RequestParam Long userId,
                                @RequestBody TripReview tripReview)
    {
        return tripReviewService.addReview(tripId,userId,tripReview);
    }
    //fetch all reviews
    @GetMapping("/fetch")
    List<TripReview> fetch(){
        return tripReviewService.fetch();
    }
    // GET by reviewId -> /api/trip_review/1
    @GetMapping("/fetch/{reviewId}")
    public TripReview getReviewById(@PathVariable Long reviewId){
        return tripReviewService.getReviewById(reviewId);
    }

    // GET all reviews for a trip -> /api/trip_review/trip/1
    @GetMapping("/fetch/trip/{tripId}")
    public List<TripReview> getReviewsByTripId(@PathVariable Long tripId){
        return tripReviewService.getReviewsByTripId(tripId);
    }

    // GET all reviews by a user -> /api/trip_review/user/1
    @GetMapping("/fetch/user/{userId}")
    public List<TripReview> getReviewsByUserId(@PathVariable Long userId){
        return tripReviewService.getReviewsByUserId(userId);
    }

    // GET specific user's review on a trip -> /api/trip_review/search?tripId=1&userId=1
    @GetMapping("/fetch/search")
    public TripReview getReviewByTripAndUser(
            @RequestParam Long tripId,
            @RequestParam Long userId){
        return tripReviewService.getReviewByTripIdAndUserId(tripId,userId);
    }

    //update
    @PutMapping("/update/{reviewId}")
    public TripReview updateReview(
            @PathVariable Long reviewId,
            @RequestParam Long userId,
            @RequestBody TripReview updatedDetails) {
        return tripReviewService.updateReview(reviewId, userId, updatedDetails);
    }

    
    @DeleteMapping("/delete/{reviewId}")
    public String deleteReview(@PathVariable Long reviewId, @RequestParam Long userId){
        return tripReviewService.deleteReview(reviewId,userId);
    }
}

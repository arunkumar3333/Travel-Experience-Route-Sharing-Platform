package com.example.Travel_Experience_Route_Sharing_Platform.Controller;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripTags;
import com.example.Travel_Experience_Route_Sharing_Platform.Service.TripTagsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trip_tags")
public class TripTagsController
{
    @Autowired
    private TripTagsService tripTagsService;

    // POST http://localhost:8080/api/trip_tags/insert?tripId=1
    @PostMapping("/insert")
    public TripTags addTag(
            @RequestParam Long tripId,
            @RequestBody TripTags tag) {
        return tripTagsService.addTag(tripId, tag);
    }

    // GET http://localhost:8080/api/trip_tags/trip/1
    @GetMapping("/trip/{tripId}")
    public List<TripTags> getTagsByTripId(@PathVariable Long tripId) {
        return tripTagsService.getTagsByTripId(tripId);
    }

    // GET http://localhost:8080/api/trip_tags/1
    @GetMapping("/tag/{tagId}")
    public TripTags getTagById(@PathVariable Long tagId) {
        return tripTagsService.getTagById(tagId);
    }

    // PUT http://localhost:8080/api/trip_tags/update/1
    @PutMapping("/update/{tagId}")
    public TripTags updateTag(@PathVariable Long tagId, @RequestBody TripTags updatedDetails) {
        return tripTagsService.updateTag(tagId, updatedDetails);
    }

    // DELETE http://localhost:8080/api/trip_tags/delete/1
    @DeleteMapping("/delete/{tagId}")
    public String deleteTag(@PathVariable Long tagId) {
        return tripTagsService.deleteTag(tagId);
    }
}

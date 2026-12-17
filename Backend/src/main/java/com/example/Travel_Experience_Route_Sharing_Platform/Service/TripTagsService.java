package com.example.Travel_Experience_Route_Sharing_Platform.Service;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Trip;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripTags;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripRepository;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripTagsRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TripTagsService {

    @Autowired
    private TripTagsRepository tripTagsRepository;

    @Autowired
    private TripRepository tripRepository;

    // CREATE
    public TripTags addTag(Long tripId, TripTags tag) {
        if (tag.getTagName() == null || tag.getTagName().trim().isEmpty()) {
            throw new IllegalArgumentException("Tag name cannot be empty.");
        }

        String normalizedTag = tag.getTagName().trim().toLowerCase();
        if (normalizedTag.length() > 50) {
            throw new IllegalArgumentException("Tag name cannot exceed 50 characters.");
        }

        if (tripTagsRepository.existsByTripIdAndTagNameIgnoreCase(tripId, normalizedTag)) {
            throw new RuntimeException("Tag '" + normalizedTag + "' already exists for this trip.");
        }

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new RuntimeException("Trip not found with id: " + tripId));

        tag.setTrip(trip);
        tag.setTagName(normalizedTag);

        return tripTagsRepository.save(tag);
    }

    // READ (all tags for a specific trip)
    public List<TripTags> getTagsByTripId(Long tripId) {
        return tripTagsRepository.findByTripId(tripId);
    }

    // READ (single tag by tagId)
    public TripTags getTagById(Long tagId) {
        return tripTagsRepository.findById(tagId)
                .orElseThrow(() -> new RuntimeException("Tag not found with id: " + tagId));
    }

    // UPDATE (rename a tag by tagId)
    public TripTags updateTag(Long tagId, TripTags updatedDetails) {
        if (updatedDetails.getTagName() == null || updatedDetails.getTagName().trim().isEmpty()) {
            throw new IllegalArgumentException("Tag name cannot be empty.");
        }

        TripTags existingTag = tripTagsRepository.findById(tagId)
                .orElseThrow(() -> new RuntimeException("Tag not found with id: " + tagId));

        String normalizedTag = updatedDetails.getTagName().trim().toLowerCase();
        if (normalizedTag.length() > 50) {
            throw new IllegalArgumentException("Tag name cannot exceed 50 characters.");
        }

        if (!existingTag.getTagName().equalsIgnoreCase(normalizedTag) &&
                tripTagsRepository.existsByTripIdAndTagNameIgnoreCase(existingTag.getTrip().getId(), normalizedTag)) {
            throw new RuntimeException("Tag '" + normalizedTag + "' already exists for this trip.");
        }

        existingTag.setTagName(normalizedTag);
        return tripTagsRepository.save(existingTag);
    }

    // DELETE (by tagId)
    public String deleteTag(Long tagId) {
        TripTags existingTag = tripTagsRepository.findById(tagId)
                .orElseThrow(() -> new RuntimeException("Tag not found with id: " + tagId));

        tripTagsRepository.delete(existingTag);
        return "Tag deleted successfully.";
    }
}
package com.example.Travel_Experience_Route_Sharing_Platform.Service;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.Trip;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripTags;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripRepository;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripTagsRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class TripTagsService {

    private final TripTagsRepository tripTagsRepository;
    private final TripRepository tripRepository;

    public TripTagsService(
            TripTagsRepository tripTagsRepository,
            TripRepository tripRepository) {
        this.tripTagsRepository = tripTagsRepository;
        this.tripRepository = tripRepository;
    }

    // CREATE
    @Transactional
    public TripTags addTag(Long tripId, TripTags tag) {
        String normalizedTag = validateAndNormalize(tag != null ? tag.getTagName() : null);

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Trip not found with id: " + tripId
                ));

        if (tripTagsRepository.existsByTripIdAndTagNameIgnoreCase(tripId, normalizedTag)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Tag '#" + normalizedTag + "' already exists for this trip."
            );
        }

        TripTags newTag = new TripTags();
        newTag.setTrip(trip);
        newTag.setTagName(normalizedTag);

        return tripTagsRepository.save(newTag);
    }

    // READ (all tag rows across all trips)
    public List<TripTags> getAllTags() {
        return tripTagsRepository.findAll();
    }

    // READ (distinct sorted tag names for clickable filter chips)
    public List<String> getAllDistinctTagNames() {
        return tripTagsRepository.findAllDistinctTagNames();
    }

    // READ (search trips by tag name; accepts "#mysore" or "mysore")
    public List<TripTags> searchByTagName(String tagName, boolean exact) {
        String normalizedTag = normalizeTag(tagName);
        if (normalizedTag.isEmpty()) {
            return List.of();
        }
        return exact
                ? tripTagsRepository.findByTagNameIgnoreCase(normalizedTag)
                : tripTagsRepository.findByTagNameContainingIgnoreCase(normalizedTag);
    }

    // READ (all tags for a specific trip)
    public List<TripTags> getTagsByTripId(Long tripId) {
        return tripTagsRepository.findByTripId(tripId);
    }

    // READ (single tag by tagId; returns null so controller sends 404)
    public TripTags getTagById(Long tagId) {
        return tripTagsRepository.findById(tagId).orElse(null);
    }

    // UPDATE (rename a tag by tagId)
    @Transactional
    public TripTags updateTag(Long tagId, TripTags updatedDetails) {
        String normalizedTag = validateAndNormalize(
                updatedDetails != null ? updatedDetails.getTagName() : null
        );

        TripTags existingTag = tripTagsRepository.findById(tagId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Tag not found with id: " + tagId
                ));

        if (!existingTag.getTagName().equalsIgnoreCase(normalizedTag) &&
                tripTagsRepository.existsByTripIdAndTagNameIgnoreCase(
                        existingTag.getTrip().getId(), normalizedTag)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Tag '#" + normalizedTag + "' already exists for this trip."
            );
        }

        existingTag.setTagName(normalizedTag);
        return tripTagsRepository.save(existingTag);
    }

    // DELETE (by tagId)
    @Transactional
    public String deleteTag(Long tagId) {
        TripTags existingTag = tripTagsRepository.findById(tagId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Tag not found with id: " + tagId
                ));

        tripTagsRepository.delete(existingTag);
        return "Tag deleted successfully.";
    }

    private String normalizeTag(String raw) {
        if (raw == null) return "";
        String cleaned = raw.trim().toLowerCase();
        while (cleaned.startsWith("#")) {
            cleaned = cleaned.substring(1).trim();
        }
        return cleaned;
    }

    private String validateAndNormalize(String raw) {
        String normalizedTag = normalizeTag(raw);
        if (normalizedTag.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tag name cannot be empty."
            );
        }
        if (normalizedTag.length() > 50) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tag name cannot exceed 50 characters."
            );
        }
        return normalizedTag;
    }
}
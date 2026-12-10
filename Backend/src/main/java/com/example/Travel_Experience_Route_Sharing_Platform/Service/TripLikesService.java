package com.example.Travel_Experience_Route_Sharing_Platform.Service;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripLikes;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripSaved;
import com.example.Travel_Experience_Route_Sharing_Platform.Repository.TripLikesRepository;
import lombok.AllArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TripLikesService {
    @Autowired
    TripLikesRepository tripLikesRepository;

    public TripLikes insert(TripLikes tripLikes)
    {
        return tripLikesRepository.save(tripLikes);
    }

    public List<TripLikes> insertMany(List<TripLikes> tripLikes)
    {
        return tripLikesRepository.saveAll(tripLikes);
    }

    public List<TripLikes> fetch()
    {
        return tripLikesRepository.findAll();
    }

    public String delete(Long id)
    {
        if(tripLikesRepository.existsById(id)){
            tripLikesRepository.deleteById(id);
            return "Deletion success";
        }
        return "Deletion unsuccess or user not found";
    }

    public TripLikes fetchid(Long id)
    {
        return tripLikesRepository.findById(id).orElse(null);
    }

    public TripLikes update(Long id, TripLikes tripLikes)
    {
        TripLikes tripLikes1=tripLikesRepository.findById(id).orElse(null);
        if(tripLikes1!=null){

           tripLikes1.setUser(tripLikes.getUser());
           tripLikes1.setTrip((tripLikes.getTrip()));

           return tripLikesRepository.save(tripLikes1);
        }
        return null;
    }
}



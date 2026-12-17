package com.example.Travel_Experience_Route_Sharing_Platform.Controller;

import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripLikes;
import com.example.Travel_Experience_Route_Sharing_Platform.Entity.TripSaved;
import com.example.Travel_Experience_Route_Sharing_Platform.Service.TripLikesService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trip_likes")
public class TripLikesController {
    @Autowired
    TripLikesService tripLikesService;

    @PostMapping("/insert")
    public TripLikes insert(@RequestBody TripLikes tripLikes){
        return tripLikesService.insert(tripLikes);
    }
    @PostMapping("/insertmany")
    public List<TripLikes> insertMany(@RequestBody List<TripLikes> tripLikes){
        return tripLikesService.insertMany(tripLikes);
    }

    @GetMapping("/fetch")
    public List<TripLikes> fetch(){
        return tripLikesService.fetch();
    }

    @GetMapping("/fetch/{id}")
    public TripLikes fetchid(@PathVariable Long id){
        return tripLikesService.fetchid(id);
    }

    @DeleteMapping("/delete/{id}")
    public String delete(@PathVariable Long id){
        return  tripLikesService.delete(id);
    }

    @PutMapping("/update/{id}")
    public TripLikes update(@PathVariable Long id,@RequestBody TripLikes tripLikes){
        return  tripLikesService.update(id,tripLikes);
    }
}





package com.clearpath.backend.controller.phase1;

import com.clearpath.backend.dto.common.MessageResponse;
import com.clearpath.backend.dto.phase1.KitResponse;
import com.clearpath.backend.dto.phase1.KitSaveResponse;
import com.clearpath.backend.dto.phase1.SaveKitRequest;
import com.clearpath.backend.entity.Kit;
import com.clearpath.backend.repository.KitRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/kits")
public class KitController {
    @Autowired
    private KitRepository kitRepository;

    @PostMapping("/save")
    public KitSaveResponse saveKit(@RequestBody SaveKitRequest request) {
        Kit kit = new Kit();
        kit.setUserId(request.getUserId());
        kit.setTitle(request.getTitle());
        kit.setServiceType(request.getServiceType());
        kit.setStatus("active");
        kit.setContent(request.getContent());
        kit.setCreatedAt(java.time.LocalDateTime.now());
        kit.setUpdatedAt(java.time.LocalDateTime.now());

        kitRepository.save(kit);
        return new KitSaveResponse("Kit save successfully", kit.getId());
    }

    @GetMapping("/list/{userId}")
    public List<KitResponse> getKits(@PathVariable Long userId) {
        return kitRepository.findByUserId(userId).stream()
                .map(KitResponse::from)
                .toList();
    }

    @GetMapping("/{kitId}")
    public KitResponse getKit(@PathVariable("kitId") Long kitId) {
        return kitRepository.findById(kitId).map(KitResponse::from).orElse(null);
    }

    @DeleteMapping("/{kitId}")
    public MessageResponse deleteKit(@PathVariable("kitId") Long kitId) {
        kitRepository.deleteById(kitId);
        return new MessageResponse("Kit deleted successfully");
    }
}

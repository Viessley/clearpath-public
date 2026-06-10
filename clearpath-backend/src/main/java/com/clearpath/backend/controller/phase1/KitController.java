package com.clearpath.backend.controller.phase1;

import com.clearpath.backend.dto.common.MessageResponse;
import com.clearpath.backend.dto.phase1.KitResponse;
import com.clearpath.backend.dto.phase1.KitSaveResponse;
import com.clearpath.backend.dto.phase1.SaveKitRequest;
import com.clearpath.backend.entity.Kit;
import com.clearpath.backend.repository.KitRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/kits")
public class KitController {
    @Autowired
    private KitRepository kitRepository;

    // userId always comes from the verified JWT (JwtAuthenticationFilter sets it as
    // the principal), never from the request body or path — that is what closes the IDOR.

    @PostMapping("/save")
    public KitSaveResponse saveKit(@RequestBody SaveKitRequest request,
                                   @AuthenticationPrincipal Long userId) {
        Kit kit = new Kit();
        kit.setUserId(userId);
        kit.setTitle(request.getTitle());
        kit.setServiceType(request.getServiceType());
        kit.setStatus("active");
        kit.setContent(request.getContent());
        kit.setCreatedAt(java.time.LocalDateTime.now());
        kit.setUpdatedAt(java.time.LocalDateTime.now());

        kitRepository.save(kit);
        return new KitSaveResponse("Kit save successfully", kit.getId());
    }

    @GetMapping("/list")
    public List<KitResponse> getKits(@AuthenticationPrincipal Long userId) {
        return kitRepository.findByUserId(userId).stream()
                .map(KitResponse::from)
                .toList();
    }

    @GetMapping("/{kitId}")
    public ResponseEntity<KitResponse> getKit(@PathVariable("kitId") Long kitId,
                                              @AuthenticationPrincipal Long userId) {
        return kitRepository.findById(kitId)
                .filter(kit -> userId.equals(kit.getUserId()))
                .map(kit -> ResponseEntity.ok(KitResponse.from(kit)))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }

    @DeleteMapping("/{kitId}")
    public ResponseEntity<MessageResponse> deleteKit(@PathVariable("kitId") Long kitId,
                                                     @AuthenticationPrincipal Long userId) {
        Kit kit = kitRepository.findById(kitId).orElse(null);
        if (kit == null || !userId.equals(kit.getUserId())) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new MessageResponse("Kit not found"));
        }
        kitRepository.deleteById(kitId);
        return ResponseEntity.ok(new MessageResponse("Kit deleted successfully"));
    }
}

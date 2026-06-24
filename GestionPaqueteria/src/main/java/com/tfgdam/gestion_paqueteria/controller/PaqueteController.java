package com.tfgdam.gestion_paqueteria.controller;

import com.tfgdam.gestion_paqueteria.domain.dto.PaqueteModRequestDTO;
import com.tfgdam.gestion_paqueteria.domain.dto.PaqueteRequestDTO;
import com.tfgdam.gestion_paqueteria.domain.dto.PaqueteResponseDTO;
import com.tfgdam.gestion_paqueteria.domain.entity.Paquete;
import com.tfgdam.gestion_paqueteria.service.impl.PaqueteService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;


@RestController
@RequestMapping("/paquetes")
public class PaqueteController
{

    @Autowired
    private PaqueteService paqueteService;

    @PostMapping("/agregarPaquete")
    public ResponseEntity<?> agregarPaquete(@RequestBody PaqueteRequestDTO dto)
    {
        Map<String, Object> response = new HashMap<>();

        try
        {
            PaqueteResponseDTO paqueteResponseDTO = paqueteService.agregarPaquete(dto);

            response.put("code", 1);
            response.put("message", "Paquete dado de alta con éxito.");
            response.put("data", paqueteResponseDTO);

            return ResponseEntity.status(HttpStatus.OK).body(response);

        }catch (Exception e)
        {
            response.put("code", 0);
            response.put("message", e.getMessage());

            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
        }

    }

    @GetMapping("/consultarPaquete")
    public ResponseEntity<?> consultarPaquete (@RequestParam String nombre)
    {
        Map<String, Object> response = new HashMap<>();
        List<Paquete> paquetes = paqueteService.consultarPaquete(nombre);

        if (paquetes.isEmpty())
        {
            response.put("code", 3);
            response.put("message", "No se encontraron paquetes con el nombre: " + nombre);
            response.put("size", paquetes.size());

            return ResponseEntity.status(HttpStatus.OK).body(response);
        }else
        {
            response.put("code", 1);
            response.put("message", "Paquetes encontrados con éxito.");
            response.put("size", paquetes.size());
            response.put("data", paquetes);

            return ResponseEntity.status(HttpStatus.OK).body(response);
        }
    }

    @DeleteMapping("/eliminarPaquete/{id}")
    public ResponseEntity<?> eliminarPaquete (@PathVariable Long id)
    {
        Map<String, Object> response = new HashMap<>();

        try
        {
            PaqueteResponseDTO paqueteResponseDTO = paqueteService.eliminarPaquete(id);

            response.put("code", 1);
            response.put("message", "Paquete eliminado con éxito.");
            response.put("data", paqueteResponseDTO);

            return ResponseEntity.status(HttpStatus.OK).body(response);

        }catch (ResponseStatusException e)

        {
            response.put("code", 0);
            response.put("message", e.getReason());

            return ResponseEntity.status(e.getStatusCode()).body(response);
        }
    }

    @PatchMapping("/modificarPaquete/{id}")
    public ResponseEntity<?> modificarPaquete (@PathVariable long id, @RequestBody PaqueteModRequestDTO dto)
    {
        Map <String, Object> response = new HashMap<>();

        try
        {
            PaqueteResponseDTO paqueteResponseDTO = paqueteService.modificarPaquete(id, dto);

            response.put("code", 1);
            response.put("message", "Datos del paquete modificados con éxito.");
            response.put("data", paqueteResponseDTO);

            return ResponseEntity.status(HttpStatus.OK).body(response);

        }catch (ResponseStatusException e)
        {
            response.put("code", 0);
            response.put("message", e.getReason());

            return ResponseEntity.status(e.getStatusCode()).body(response);
        }
    }
}

package com.tfgdam.gestion_paqueteria.service.impl;
import com.tfgdam.gestion_paqueteria.domain.dto.CamionGlobalResponseDTO;
import com.tfgdam.gestion_paqueteria.domain.dto.CamionModRequestDTO;
import com.tfgdam.gestion_paqueteria.domain.dto.CamionNuevoRequestDTO;
import com.tfgdam.gestion_paqueteria.domain.entity.Camion;
import com.tfgdam.gestion_paqueteria.repository.CamionRepository;
import com.tfgdam.gestion_paqueteria.repository.PaqueteRepository;
import enums.EstadoCamion;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class CamionService {

    @Autowired
    private CamionRepository camionRepository;
    private PaqueteRepository paqueteRepository;



    public List<Camion> listaCamiones(){
        return  camionRepository.findAll();
    }

    public Optional<Camion> asignarCamion (String matricula){
        return camionRepository.findById(matricula);
    }

    public List<Camion> CamionesDisponibles(){

        return camionRepository.findByEstado(EstadoCamion.DISPONIBLE);
    }
    public List<Camion> camionesEn_Ruta(){

        return camionRepository.findByEstado(EstadoCamion.EN_RUTA);
    }

    public CamionGlobalResponseDTO agregarVehiculo(CamionNuevoRequestDTO dto)
    {
        Optional<Camion> optional = camionRepository.findByMatricula(dto.getMatricula());

        if (optional.isPresent())
        {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Error. Ya existe un vehículo dado de alta con matrícula: " + dto.getMatricula());
        }

        Camion camion = optional.get();
        camion.setEstado(EstadoCamion.DISPONIBLE);
        camionRepository.save(camion);
        return new CamionGlobalResponseDTO(camion.getMatricula(), camion.getAnchoPlataforma(), camion.getAltoPlataforma(), camion.getLargoPlataforma(), camion.getPesoMaximo(), camion.getEstado().toString());
    }

    public CamionGlobalResponseDTO eliminarVehiculo (String matricula)
    {
        Optional<Camion> optional = camionRepository.findByMatricula(matricula.trim());

        if (optional.isEmpty())
        {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Error. Vehículo no encontrado con matrícula: " + matricula);
        }

        Camion camion = optional.get();

        if (camion.getEstado().equals(EstadoCamion.EN_RUTA))
        {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Error. El vehículo con matrícula " + matricula + " se encuentra en ruta actualmente, no se puede eliminar.");
        }

        camionRepository.delete(camion);
        return new CamionGlobalResponseDTO(camion.getMatricula(), camion.getAnchoPlataforma(), camion.getAltoPlataforma(), camion.getLargoPlataforma(), camion.getPesoMaximo(), "Eliminado");
    }

    public CamionGlobalResponseDTO modificarVehiculo (String matricula, CamionModRequestDTO dto)
    {
        Optional<Camion> optional = camionRepository.findByMatricula(matricula.trim());

        if (optional.isEmpty())
        {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Error. Vehículo no encontrado con matrícula: " + matricula);
        }

        Camion camion = optional.get();

        if (camion.getEstado().equals(EstadoCamion.EN_RUTA))
        {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Error. El vehículo con matrícula " + matricula + " se encuentra en ruta actualmente, no se puede modificar.");
        }

        if (dto.getNuevoAncho_plataforma() != null) camion.setAnchoPlataforma(dto.getNuevoAncho_plataforma());
        if (dto.getNuevoAlto_plataforma() != null) camion.setAltoPlataforma(dto.getNuevoAlto_plataforma());
        if (dto.getNuevoLargo_plataforma() != null) camion.setLargoPlataforma(dto.getNuevoLargo_plataforma());
        if (dto.getNuevoPeso_maximo() != null) camion.setPesoMaximo(dto.getNuevoPeso_maximo());

        Camion actualizado = camionRepository.save(camion);
        return new CamionGlobalResponseDTO(actualizado.getMatricula(), actualizado.getAnchoPlataforma(), actualizado.getAltoPlataforma(), actualizado.getLargoPlataforma(), actualizado.getPesoMaximo(), actualizado.getEstado().toString());
    }

}


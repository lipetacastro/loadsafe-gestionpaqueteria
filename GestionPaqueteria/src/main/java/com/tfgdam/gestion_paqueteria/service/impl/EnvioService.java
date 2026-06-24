package com.tfgdam.gestion_paqueteria.service.impl;
import com.tfgdam.gestion_paqueteria.domain.dto.EnvioCreateRequestDTO;
import com.tfgdam.gestion_paqueteria.domain.dto.EnvioResponseDTO;
import com.tfgdam.gestion_paqueteria.domain.dto.PaqueteEnvioResponseDTO;
import com.tfgdam.gestion_paqueteria.domain.entity.Camion;
import com.tfgdam.gestion_paqueteria.domain.entity.Cliente;
import com.tfgdam.gestion_paqueteria.domain.entity.Envio;
import com.tfgdam.gestion_paqueteria.domain.entity.Paquete;
import com.tfgdam.gestion_paqueteria.repository.CamionRepository;
import com.tfgdam.gestion_paqueteria.repository.ClienteRepository;
import com.tfgdam.gestion_paqueteria.repository.EnvioRepository;
import com.tfgdam.gestion_paqueteria.repository.PaqueteRepository;
import enums.EstadoCamion;
import enums.EstadoPaquete;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class EnvioService {

    @Autowired
    private EnvioRepository envioRepository;
    @Autowired
    private PaqueteRepository paqueteRepository;
    @Autowired
    private CamionRepository camionRepository;
    @Autowired
    private ClienteRepository clienteRepository;

    public EnvioResponseDTO crearEnvio(EnvioCreateRequestDTO dto){

        Optional<Cliente> optionalCliente = clienteRepository.findById(dto.getIdCliente());
        Optional<Camion> optionalCamion = camionRepository.findByMatricula(dto.getMatriculaVehiculo());
        List<Paquete> paquetes = paqueteRepository.findAllById(dto.getIdPaquetes());

        if (optionalCliente.isEmpty())
        {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cliente no encontrado con id: " + dto.getIdCliente());
        } else if (optionalCamion.isEmpty())
        {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Vehículo no encontrado con matrícula: " + dto.getMatriculaVehiculo());
        } else if (paquetes.size() != dto.getIdPaquetes().size())
        {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Uno o más paquetes no encontrados");
        }

        Cliente cliente = optionalCliente.get();
        Camion camion = optionalCamion.get();

        // Validaciones de disponibilidad
        if (camion.getEstado() != EstadoCamion.DISPONIBLE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El camión con matrícula " + dto.getMatriculaVehiculo() + " no está disponible");
        }

        List<Paquete> paquetesNoDisponibles = paquetes.stream()
            .filter(p -> p.getEstado() != EstadoPaquete.PENDIENTE)
            .toList();

        if (!paquetesNoDisponibles.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Los siguientes paquetes no están disponibles: " +
                paquetesNoDisponibles.stream().map(p -> String.valueOf(p.getIdPaquete())).toList());
        }

        Envio envio = new Envio();
        envio.setFechaEnvio(dto.getFechaEnvio());
        envio.setCamion(camion);
        envio.setCliente(cliente);

        camion.setEstado(EstadoCamion.EN_RUTA);
        paquetes.forEach(p -> {
            p.setEstado(EstadoPaquete.CARGADO);
            p.setEnvio(envio);
        });

        envio.getPaquetes().addAll(paquetes);
        envioRepository.save(envio);

        return EnvioResponseDTO.from(envio);
    }

    public List<EnvioResponseDTO> mostrarTodosLosEnvios()
    {
        return envioRepository.findAll().stream().map(EnvioResponseDTO::from).toList();
    }

    public List<EnvioResponseDTO> mostrarEnviosPorFechas(LocalDate fechaInicio, LocalDate fechaFin) {

        if (fechaInicio.isAfter(fechaFin)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La fecha inicio no puede ser posterior a la fecha fin.");
        }

        return envioRepository.findByFechaEnvioBetween(fechaInicio, fechaFin)
            .stream()
            .map(EnvioResponseDTO::from)
            .toList();
    }

    public Envio actualizarEnvio(Envio envio){

        return envioRepository.save(envio);
    }

    public void borrarEnvio(Envio envio){

        envioRepository.delete(envio);
    }
}







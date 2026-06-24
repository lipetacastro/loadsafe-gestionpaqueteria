package com.tfgdam.gestion_paqueteria.domain.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.*;

@Data
@AllArgsConstructor
@NoArgsConstructor

@Entity
@Table(name = "usuarios")
public class Usuario {

    @Id
    private String dni;

    @Column
    private String nombre;

    @Column
    private String apellidos;

    @Column
    private String contrasenia;

    @Column
    private Camion camion;


    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_rol")
    @JsonBackReference("usuario-rol")
    private Rol rol;

}

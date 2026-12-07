package com.family.tree;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Point d'entrée de l'application. */
@SpringBootApplication
@EnableScheduling
public class VibeGenealogy {
    public static void main(String[] args) {
        SpringApplication.run(VibeGenealogy.class, args);
    }
}

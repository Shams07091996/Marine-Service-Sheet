from django.db import models


class Opr(models.Model):
    name = models.CharField(max_length=100)
    active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class Poc(models.Model):
    name = models.CharField(max_length=100)
    active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class ExchangeRate(models.Model):
    month = models.CharField(max_length=7)
    rate = models.DecimalField(max_digits=10, decimal_places=4)

    class Meta:
        ordering = ['-month']

    def __str__(self):
        return f"{self.month}: {self.rate}"


class Agent(models.Model):
    name   = models.CharField(max_length=100)
    active = models.BooleanField(default=True)

    def __str__(self):
        return self.name